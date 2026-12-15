import { buildSchema } from "graphql";

export const schema = buildSchema(`
  type Category {
    id: Int!
    slug: String!
    name: String!
  }

  type Product {
    id: Int!
    name: String!
    price: Int!
    onSale: Boolean!
    category: Category!
  }

  type Query {
    products(onSale: Boolean, limit: Int = 12): [Product!]!
    product(id: Int!): Product
  }
`);
