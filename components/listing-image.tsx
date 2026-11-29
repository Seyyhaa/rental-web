import { Bike } from "lucide-react";
import type { Listing } from "@/lib/api";

const fixtures: Record<string, string> = {
  "demo-scooter": "scooter.jpg", "demo-motorbike": "motorbike.jpg",
  "demo-bicycle": "bicycle.jpg", "other-scooter": "street.jpg",
};

export function ListingImage({ listing, selected, eager }: { listing: Listing; selected?: string; eager?: boolean }) {
  const id = selected ?? listing.images[0];
  const fixture = fixtures[listing.id];
  const source = id ? `/api/media/files/${encodeURIComponent(id)}/view` : fixture ? `/images/${fixture}` : null;
  return source ? <img className="listing-image" src={source} alt={listing.name} loading={eager ? "eager" : "lazy"} />
    : <div className="listing-image image-placeholder" aria-hidden="true"><Bike size={55} /></div>;
}
