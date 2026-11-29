import { ReturnReceipt } from "@/components/rental-detail";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ReturnReceipt id={(await params).id} />;
}
