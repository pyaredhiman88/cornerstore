import LiveStock from "./LiveStock";

// Never cached: how many are left changes with every order. The label comes from the API, decided there in one place.
export default async function Stock({ id, name }: { id: number; name: string }) {
  const response = await fetch(`${process.env.API_URL}/api/v1/products/${id}`);
  const product = await response.json();
  return <LiveStock id={id} name={name} initial={product.stockLabel} />;
}
