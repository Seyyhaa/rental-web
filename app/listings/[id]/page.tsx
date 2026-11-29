import { ListingDetail } from "@/components/listing-detail";
export default async function Page({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ start?: string; end?: string }>
}) {
  return <ListingDetail id={(await params).id} dates={await searchParams} />;
}
