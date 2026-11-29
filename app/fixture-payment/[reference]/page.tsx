import { FixtureCheckout } from "@/components/fixture-checkout";
export default async function Page({ params }: { params: Promise<{ reference: string }> }) {
  return <FixtureCheckout reference={(await params).reference} />;
}
