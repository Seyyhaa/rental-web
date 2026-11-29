import { Account } from "@/components/account";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <Account query={await searchParams} />;
}
