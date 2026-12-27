export async function generateHash(bytes) {
  const hashBuffer = await crypto.subtle.digest("SHA-256", bytes);

  const hashArray = new Uint8Array(hashBuffer);

  let hashHex = "";

  for (let i = 0; i < hashArray.length; i++) {
    hashHex += hashArray[i].toString(16).padStart(2, "0");
  }

  return hashHex;
}
