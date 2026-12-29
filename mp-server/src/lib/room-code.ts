const ROOM_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const ROOM_CODE_LEN = 6;
const ROOM_CODE_REGEX = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;

export function generateRoomCode(): string {
  const len = ROOM_CODE_ALPHABET.length;
  const maxValid = 256 - (256 % len);
  let code = "";

  while (code.length < ROOM_CODE_LEN) {
    const buf = new Uint8Array(12);
    crypto.getRandomValues(buf);
    for (const byte of buf) {
      if (byte >= maxValid) continue;
      code += ROOM_CODE_ALPHABET[byte % len];
      if (code.length >= ROOM_CODE_LEN) break;
    }
  }

  return code;
}

export function isValidRoomCode(code: string): boolean {
  return ROOM_CODE_REGEX.test(code.trim().toUpperCase());
}
