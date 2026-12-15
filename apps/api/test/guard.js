// Runs once, before any test file. The tests empty tables, so they must never reach a real database.
export default function () {
    const name = new URL(process.env.DATABASE_URL).pathname.slice(1);
    if (!name.endsWith("_test")) {
        throw new Error(`Refusing to run tests on "${name}": the database name must end in _test`);
    }
}
