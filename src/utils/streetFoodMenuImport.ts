import { isRemovedPizzaCornerParcelCharge } from './streetFoodImageMatcher';

export interface ParsedMenuRowInput {
  rowNumber: number;
  category: string;
  name: string;
  nameHi: string;
  priceRaw: string;
  price: number | null;
  discountPriceRaw: string;
  discountPrice: number | null;
  unit: string;
  description: string;
  stockQtyRaw: string;
  stockQty: number | undefined;
  imageUrl: string;
  available: boolean;
}

export type MenuRowValidationStatus = 'valid' | 'duplicate_file' | 'duplicate_existing' | 'invalid';

export interface ValidatedMenuRow extends ParsedMenuRowInput {
  status: MenuRowValidationStatus;
  errors: string[];
  existingProductId?: string;
  preservedImageUrl?: string;
}

export interface StreetFoodImportValidationResult {
  fileName: string;
  totalRows: number;
  rows: ValidatedMenuRow[];
  validRows: ValidatedMenuRow[];
  duplicateRows: ValidatedMenuRow[];
  invalidRows: ValidatedMenuRow[];
  missingColumnsError?: string;
}

export const PIZZA_CORNER_CSV_ASSET_PATH = '/assets/aistudio/pizza_corner_menu_2d4cb71b.csv';

export function slugifyVendorId(vendorName: string): string {
  const clean = vendorName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 56);
  return clean || `vendor_${Date.now().toString(36)}`;
}

export function normalizeMenuProductName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeHeaderKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^\uFEFF/, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function parsePriceValue(raw: string): number | null {
  const cleaned = raw
    .trim()
    .replace(/₹|rs\.?|inr/gi, '')
    .replace(/,/g, '')
    .trim();
  if (!cleaned) return null;
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return Math.round(num * 100) / 100;
}

function parseBooleanValue(raw: string, fallback = true): boolean {
  const v = raw.trim().toLowerCase();
  if (!v) return fallback;
  if (['false', '0', 'no', 'n', 'out', 'unavailable', 'disabled'].includes(v)) return false;
  if (['true', '1', 'yes', 'y', 'in', 'available', 'enabled'].includes(v)) return true;
  return fallback;
}

export function parseDelimitedText(text: string): string[][] {
  const stripped = text.replace(/^\uFEFF/, '');
  const firstLine = stripped.split(/\r?\n/, 1)[0] || '';
  const commaCount = (firstLine.match(/,/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const delimiter = tabCount > commaCount && tabCount >= semiCount ? '\t' : semiCount > commaCount ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < stripped.length; i++) {
    const ch = stripped[i];
    if (inQuotes) {
      if (ch === '"') {
        if (stripped[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (stripped[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function colLettersToIndex(letters: string): number {
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser ZIP decompression is unavailable. Please upload a .csv file.');
  }
  const stream = new Blob([compressed as unknown as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

async function extractZipEntries(buffer: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const decoder = new TextDecoder('utf-8');
  const entries = new Map<string, Uint8Array>();

  // Locate End of Central Directory record (0x06054b50)
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Invalid .xlsx archive. Please upload a valid Excel (.xlsx) or CSV file.');
  }

  const centralDirSize = view.getUint32(eocdOffset + 12, true);
  const centralDirOffset = view.getUint32(eocdOffset + 16, true);
  let cursor = centralDirOffset;
  const centralDirEnd = centralDirOffset + centralDirSize;

  while (cursor + 46 <= centralDirEnd && cursor + 46 <= bytes.length) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break;
    const compressionMethod = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);
    const fileName = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLen));

    if (localHeaderOffset + 30 <= bytes.length && view.getUint32(localHeaderOffset, true) === 0x04034b50) {
      const localNameLen = view.getUint16(localHeaderOffset + 26, true);
      const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const rawSlice = bytes.subarray(dataStart, dataStart + compressedSize);
      if (compressionMethod === 0) {
        entries.set(fileName, rawSlice);
      } else if (compressionMethod === 8) {
        const inflated = await inflateRawBytes(rawSlice);
        entries.set(fileName, inflated);
      }
    }

    cursor += 46 + nameLen + extraLen + commentLen;
  }

  return entries;
}

export async function parseXlsxBuffer(buffer: ArrayBuffer): Promise<string[][]> {
  const entries = await extractZipEntries(buffer);
  const decoder = new TextDecoder('utf-8');
  const parser = new DOMParser();

  // Shared strings table
  const sharedStrings: string[] = [];
  const ssBytes = entries.get('xl/sharedStrings.xml');
  if (ssBytes) {
    const ssDoc = parser.parseFromString(decoder.decode(ssBytes), 'application/xml');
    const sis = ssDoc.getElementsByTagName('si');
    for (let i = 0; i < sis.length; i++) {
      const ts = sis[i].getElementsByTagName('t');
      let combined = '';
      for (let j = 0; j < ts.length; j++) {
        combined += ts[j].textContent || '';
      }
      sharedStrings.push(combined);
    }
  }

  // Locate first worksheet path
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const wbBytes = entries.get('xl/workbook.xml');
  const relsBytes = entries.get('xl/_rels/workbook.xml.rels');
  if (wbBytes && relsBytes) {
    const wbDoc = parser.parseFromString(decoder.decode(wbBytes), 'application/xml');
    const relsDoc = parser.parseFromString(decoder.decode(relsBytes), 'application/xml');
    const firstSheet = wbDoc.getElementsByTagName('sheet')[0];
    const rId = firstSheet?.getAttribute('r:id') || firstSheet?.getAttribute('id');
    if (rId) {
      const rels = relsDoc.getElementsByTagName('Relationship');
      for (let i = 0; i < rels.length; i++) {
        if (rels[i].getAttribute('Id') === rId) {
          const target = (rels[i].getAttribute('Target') || '').replace(/^\/+/, '');
          if (target) {
            sheetPath = target.startsWith('xl/') ? target : `xl/${target}`;
          }
          break;
        }
      }
    }
  }

  const sheetBytes =
    entries.get(sheetPath) ||
    Array.from(entries.entries()).find(([k]) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))?.[1];

  if (!sheetBytes) {
    throw new Error('No worksheet found inside the .xlsx file.');
  }

  const sheetDoc = parser.parseFromString(decoder.decode(sheetBytes), 'application/xml');
  const rowEls = sheetDoc.getElementsByTagName('row');
  const grid: string[][] = [];

  for (let r = 0; r < rowEls.length; r++) {
    const cells = rowEls[r].getElementsByTagName('c');
    const rowArr: string[] = [];
    for (let c = 0; c < cells.length; c++) {
      const cellEl = cells[c];
      const ref = cellEl.getAttribute('r') || '';
      const colLetters = ref.replace(/\d+/g, '');
      const colIdx = colLetters ? colLettersToIndex(colLetters.toUpperCase()) : rowArr.length;
      const cellType = cellEl.getAttribute('t') || '';

      let val = '';
      if (cellType === 'inlineStr') {
        const ts = cellEl.getElementsByTagName('t');
        for (let k = 0; k < ts.length; k++) val += ts[k].textContent || '';
      } else {
        const vEl = cellEl.getElementsByTagName('v')[0];
        const rawV = vEl?.textContent || '';
        if (cellType === 's') {
          const idx = Number(rawV);
          val = Number.isInteger(idx) && sharedStrings[idx] !== undefined ? sharedStrings[idx] : '';
        } else {
          val = rawV;
        }
      }

      while (rowArr.length <= colIdx) rowArr.push('');
      rowArr[colIdx] = val;
    }
    if (rowArr.some((x) => x.trim() !== '')) {
      grid.push(rowArr);
    }
  }

  return grid;
}

export async function parseMenuFileToTable(file: File): Promise<string[][]> {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.xls')) {
    throw new Error(
      'Legacy binary .xls files are not directly readable. Please save/export as .xlsx or .csv and upload again.'
    );
  }
  if (lowerName.endsWith('.xlsx')) {
    const buf = await file.arrayBuffer();
    return parseXlsxBuffer(buf);
  }
  const text = await file.text();
  return parseDelimitedText(text);
}

const HEADER_ALIASES = {
  category: ['category', 'cat', 'section', 'group', 'menu_category', 'item_category'],
  name: ['item_name', 'item', 'name', 'product_name', 'product', 'dish', 'dish_name', 'title'],
  nameHi: ['name_hi', 'hindi_name', 'item_name_hi', 'hindi', 'hi_name'],
  price: ['price_inr', 'price', 'selling_price', 'rate', 'amount', 'mrp', 'cost', 'rs'],
  discountPrice: ['discount_price', 'discounted_price', 'offer_price', 'sale_price'],
  unit: ['unit', 'pack', 'size', 'serving', 'portion', 'plate_size'],
  description: ['description', 'desc', 'details', 'notes', 'ingredients'],
  stockQty: ['stock_qty', 'stock', 'stock_quantity', 'qty_available'],
  imageUrl: ['image_url', 'image', 'photo', 'photo_url', 'img'],
  available: ['available', 'in_stock', 'status', 'is_available'],
};

function findColIndex(headers: string[], aliases: string[]): number {
  for (const alias of aliases) {
    const idx = headers.indexOf(alias);
    if (idx !== -1) return idx;
  }
  return -1;
}

export function validateStreetFoodMenuTable(
  table: string[][],
  fileName: string,
  existingVendorItems: Array<{ id: string; n: string; imageUrl?: string }>,
  vendorId?: string
): StreetFoodImportValidationResult {
  if (!table.length) {
    return {
      fileName,
      totalRows: 0,
      rows: [],
      validRows: [],
      duplicateRows: [],
      invalidRows: [],
      missingColumnsError: 'The uploaded file appears to be empty.',
    };
  }

  const rawHeaders = table[0].map(normalizeHeaderKey);
  const colIdx = {
    category: findColIndex(rawHeaders, HEADER_ALIASES.category),
    name: findColIndex(rawHeaders, HEADER_ALIASES.name),
    nameHi: findColIndex(rawHeaders, HEADER_ALIASES.nameHi),
    price: findColIndex(rawHeaders, HEADER_ALIASES.price),
    discountPrice: findColIndex(rawHeaders, HEADER_ALIASES.discountPrice),
    unit: findColIndex(rawHeaders, HEADER_ALIASES.unit),
    description: findColIndex(rawHeaders, HEADER_ALIASES.description),
    stockQty: findColIndex(rawHeaders, HEADER_ALIASES.stockQty),
    imageUrl: findColIndex(rawHeaders, HEADER_ALIASES.imageUrl),
    available: findColIndex(rawHeaders, HEADER_ALIASES.available),
  };

  const missingHeaders: string[] = [];
  if (colIdx.category === -1) missingHeaders.push('category');
  if (colIdx.name === -1) missingHeaders.push('item_name / name');
  if (colIdx.price === -1) missingHeaders.push('price_inr / price');

  if (missingHeaders.length > 0) {
    return {
      fileName,
      totalRows: Math.max(0, table.length - 1),
      rows: [],
      validRows: [],
      duplicateRows: [],
      invalidRows: [],
      missingColumnsError: `Missing required column(s): ${missingHeaders.join(', ')}. Expected headers like: category, item_name, price_inr.`,
    };
  }

  const existingByNormName = new Map<string, { id: string; imageUrl?: string }>();
  for (const item of existingVendorItems) {
    existingByNormName.set(normalizeMenuProductName(item.n), {
      id: item.id,
      imageUrl: item.imageUrl,
    });
  }

  const seenInFile = new Set<string>();
  const dataRows = table.slice(1);
  const parsedInputs: ParsedMenuRowInput[] = dataRows.map((cells, idx) => {
    const get = (col: number) => (col >= 0 && cells[col] !== undefined ? String(cells[col]).trim() : '');
    const category = get(colIdx.category);
    const name = get(colIdx.name);
    const nameHi = get(colIdx.nameHi);
    const priceRaw = get(colIdx.price);
    const price = parsePriceValue(priceRaw);
    const discountPriceRaw = get(colIdx.discountPrice);
    const discountPrice = discountPriceRaw ? parsePriceValue(discountPriceRaw) : null;
    const unit = get(colIdx.unit);
    const description = get(colIdx.description);
    const stockQtyRaw = get(colIdx.stockQty);
    const parsedQtyNum = stockQtyRaw ? Number(stockQtyRaw) : NaN;
    const stockQty =
      stockQtyRaw && Number.isInteger(parsedQtyNum) && parsedQtyNum >= 0 && parsedQtyNum <= 100000
        ? parsedQtyNum
        : undefined;
    const imageUrl = get(colIdx.imageUrl);
    const available = parseBooleanValue(get(colIdx.available), true);

    return {
      rowNumber: idx + 2,
      category,
      name,
      nameHi,
      priceRaw,
      price,
      discountPriceRaw,
      discountPrice,
      unit,
      description,
      stockQtyRaw,
      stockQty,
      imageUrl,
      available,
    };
  });

  const validatedRows = parsedInputs.map((row) =>
    validateSingleParsedMenuRow(row, seenInFile, existingByNormName, vendorId)
  );

  return {
    fileName,
    totalRows: validatedRows.length,
    rows: validatedRows,
    validRows: validatedRows.filter((r) => r.status === 'valid'),
    duplicateRows: validatedRows.filter(
      (r) => r.status === 'duplicate_file' || r.status === 'duplicate_existing'
    ),
    invalidRows: validatedRows.filter((r) => r.status === 'invalid'),
  };
}

function validateSingleParsedMenuRow(
  row: ParsedMenuRowInput,
  seenInFile: Set<string>,
  existingByNormName: Map<string, { id: string; imageUrl?: string }>,
  vendorId?: string
): ValidatedMenuRow {
  const errors: string[] = [];

  if (!row.name.trim()) {
    errors.push('Missing item name');
  } else if (row.name.trim().length > 120) {
    errors.push('Item name exceeds 120 characters');
  }

  if (!row.category.trim()) {
    errors.push('Missing category');
  } else if (row.category.trim().length > 80) {
    errors.push('Category exceeds 80 characters');
  }

  if (row.price === null) {
    errors.push(row.priceRaw ? `Invalid price "${row.priceRaw}"` : 'Missing price');
  } else if (row.price < 0 || row.price > 100000) {
    errors.push('Price must be between ₹0 and ₹100,000');
  }

  if (row.discountPriceRaw) {
    if (row.discountPrice === null) {
      errors.push(`Invalid discount price "${row.discountPriceRaw}"`);
    } else if (row.discountPrice < 0 || (row.price !== null && row.discountPrice >= row.price)) {
      errors.push('Discount price must be less than regular price');
    }
  }

  if (row.stockQtyRaw && row.stockQty === undefined) {
    errors.push(`Invalid stock quantity "${row.stockQtyRaw}"`);
  }

  if (errors.length > 0) {
    return { ...row, status: 'invalid', errors };
  }

  const norm = normalizeMenuProductName(row.name);
  const existing = existingByNormName.get(norm);
  if (existing) {
    return {
      ...row,
      status: 'duplicate_existing',
      errors: ['Already exists under this vendor'],
      existingProductId: existing.id,
      preservedImageUrl: existing.imageUrl,
    };
  }

  if (seenInFile.has(norm)) {
    return {
      ...row,
      status: 'duplicate_file',
      errors: ['Duplicate row in uploaded file'],
    };
  }

  if (
    vendorId &&
    isRemovedPizzaCornerParcelCharge({
      vendorId,
      category: row.category,
      name: row.name,
    })
  ) {
    return {
      ...row,
      status: 'duplicate_existing',
      errors: ['Parcel charge excluded for Pizza Corner'],
    };
  }

  seenInFile.add(norm);
  return {
    ...row,
    status: 'valid',
    errors: [],
  };
}

export function revalidateMenuRows(
  rows: ParsedMenuRowInput[],
  existingVendorItems: Array<{ id: string; n: string; imageUrl?: string }>,
  vendorId?: string
): Pick<
  StreetFoodImportValidationResult,
  'rows' | 'validRows' | 'duplicateRows' | 'invalidRows' | 'totalRows'
> {
  const existingByNormName = new Map<string, { id: string; imageUrl?: string }>();
  for (const item of existingVendorItems) {
    existingByNormName.set(normalizeMenuProductName(item.n), {
      id: item.id,
      imageUrl: item.imageUrl,
    });
  }
  const seenInFile = new Set<string>();
  const validated = rows.map((row) =>
    validateSingleParsedMenuRow(row, seenInFile, existingByNormName, vendorId)
  );
  return {
    totalRows: validated.length,
    rows: validated,
    validRows: validated.filter((r) => r.status === 'valid'),
    duplicateRows: validated.filter(
      (r) => r.status === 'duplicate_file' || r.status === 'duplicate_existing'
    ),
    invalidRows: validated.filter((r) => r.status === 'invalid'),
  };
}
