export type RosterDraft = {
  playerName: string;
  jerseyNumber: string;
  size: string;
};

function parseRecords(source: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(field.trim());
      field = "";
    } else if (character === "\n") {
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else if (character !== "\r") {
      field += character;
    }
  }
  if (quoted) throw new Error("The CSV has an unclosed quoted field.");
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function normalizeHeader(value: string) {
  return value.replace(/^\uFEFF/, "").toLowerCase().replace(/[\s_-]+/g, "");
}

export function parseRosterCsv(source: string): RosterDraft[] {
  const rows = parseRecords(source);
  if (rows.length < 2) throw new Error("Include a header and at least one player row.");
  if (rows.length > 501) throw new Error("Import no more than 500 players at once.");

  const headers = rows[0].map(normalizeHeader);
  const nameIndex = headers.findIndex((value) => value === "playername" || value === "name");
  const numberIndex = headers.findIndex((value) => value === "jerseynumber" || value === "number");
  const sizeIndex = headers.findIndex((value) => value === "size");
  if (nameIndex < 0 || numberIndex < 0 || sizeIndex < 0) {
    throw new Error("CSV headers must include playerName, jerseyNumber, and size.");
  }

  const entries = rows.slice(1).map((values, index) => {
    const playerName = values[nameIndex]?.trim() ?? "";
    const jerseyNumber = values[numberIndex]?.trim().toUpperCase() ?? "";
    const size = values[sizeIndex]?.trim() ?? "";
    if (!playerName || !jerseyNumber || !size) {
      throw new Error(`CSV row ${index + 2} is missing a name, number, or size.`);
    }
    return { playerName, jerseyNumber, size };
  });
  const numbers = new Set<string>();
  for (const entry of entries) {
    if (numbers.has(entry.jerseyNumber)) throw new Error(`Jersey number ${entry.jerseyNumber} appears more than once.`);
    numbers.add(entry.jerseyNumber);
  }
  return entries;
}
