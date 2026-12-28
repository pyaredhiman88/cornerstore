// Where does each key live? Three ways to choose a database, counted (28.7)
const { createHash } = require("node:crypto");

// Pretend data: a hundred thousand user ids
const keys = Array.from({ length: 100_000 }, (_, i) => `user:${i + 1}`);

// A hash: any text to a scrambled whole number. The same text always gives the same number
const hash = text => createHash("md5").update(text).digest().readUInt32BE(0);

// How many keys each database gets, and how many change database between two ways of placing them
function spread(place) {
    const counts = {};
    for (const key of keys) counts[place(key)] = (counts[place(key)] ?? 0) + 1;
    return Object.fromEntries(Object.entries(counts).sort());
}
function moved(before, after) {
    return keys.filter(key => before(key) !== after(key)).length;
}

// Part one: hash, then the remainder
const byRemainder = (key, databases) => hash(key) % databases;
console.log("remainder, 4 databases:", spread(key => byRemainder(key, 4)));
console.log("4 to 5, keys moved:", moved(key => byRemainder(key, 4), key => byRemainder(key, 5)));
console.log("10 to 11, keys moved:", moved(key => byRemainder(key, 10), key => byRemainder(key, 11)));

// Part two: a ring. Each database's name is hashed onto a dial; a key walks clockwise to the first name it meets
function ring(names, points = 1) {
    const dial = [];
    for (const name of names) {
        for (let p = 1; p <= points; p++) dial.push({ at: hash(points === 1 ? name : name + p), name });
    }
    return dial.sort((a, b) => a.at - b.at);
}
function onRing(dial, key) {
    const at = hash(key);
    const next = dial.find(point => point.at >= at);   // the first point at or after the key
    return (next ?? dial[0]).name;                      // past the last one: round to the start
}
const four = ["A", "B", "C", "D"];
const onePoint = ring(four);
console.log("ring, one point each:", spread(key => onRing(onePoint, key)));

// Part three: a hundred points for each database
const before = ring(four, 100), withE = ring([...four, "E"], 100), withoutB = ring(["A", "C", "D"], 100);
console.log("ring, 100 points each:", spread(key => onRing(before, key)));
console.log("add E, keys moved:", moved(key => onRing(before, key), key => onRing(withE, key)));
console.log("every one to E?", keys.every(key => onRing(before, key) === onRing(withE, key) || onRing(withE, key) === "E"));
console.log("B gone, keys moved:", moved(key => onRing(before, key), key => onRing(withoutB, key)));
