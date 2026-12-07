import { useJsApiLoader } from "@react-google-maps/api"

// One loader for the whole app (same id): every library any page needs must be
// listed here. "places" is for the Edit Listing map's address search.
const LIBRARIES: ("drawing" | "places" | "geometry")[] = ["drawing", "places"]

export function useGoogleMaps() {
  return useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAP_KEY!,
    libraries: LIBRARIES,
  })
}