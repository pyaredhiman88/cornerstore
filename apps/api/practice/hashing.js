import bcrypt from "bcrypt";

console.time("hash");
const hash = await bcrypt.hash("sunshine1", 12);
console.timeEnd("hash");
console.log(hash);

console.log(await bcrypt.compare("sunshine1", hash));
console.log(await bcrypt.compare("sunshine2", hash));
