// Ask our GraphQL schema a question from the terminal, and count the database queries it took:
//   node --env-file=.env ask.js "{ products(limit: 3) { name } }"
import { graphql } from "graphql";
import { schema } from "./src/graphql/schema.js";
import { rootValue } from "./src/graphql/resolvers.js";
import { prisma } from "./src/db.js";

let queries = 0;
prisma.$on("query", () => queries++);
const answer = await graphql({ schema, rootValue, source: process.argv[2] });
console.log(JSON.stringify(answer, null, 2));
console.log(`database queries: ${queries}`);
await prisma.$disconnect();
