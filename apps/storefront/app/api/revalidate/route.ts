import { revalidateTag } from "next/cache";

// Our API calls this after the admin saves a product: throw its cached answers away now
export async function POST(request: Request) {
  if (request.headers.get("x-revalidate-secret") !== process.env.REVALIDATE_SECRET) {
    return Response.json({ error: "Not allowed" }, { status: 401 });
  }
  const { id } = await request.json();
  revalidateTag(`product-${id}`, { expire: 0 });
  revalidateTag("products", { expire: 0 });
  return Response.json({ revalidated: id });
}
