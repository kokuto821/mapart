import { Attribution } from "../components/Attribution";
import { ExportOverlay } from "../components/ExportOverlay";
import { Footer } from "../components/Footer";
import { PhotoBadge } from "../components/PhotoBadge";
import { PwaStatus } from "../components/PwaStatus";
import { SearchBar } from "../components/SearchBar";
import { Sheet } from "../components/Sheet";
import { MapControls } from "../map/MapControls";
import { MapView } from "../map/MapView";

export default function App() {
  return (
    <main className="relative h-dvh w-full overflow-hidden">
      <MapView />
      <MapControls />
      <SearchBar />
      <PwaStatus />
      <PhotoBadge />
      <Attribution />
      <Footer />
      <Sheet />
      <ExportOverlay />
    </main>
  );
}
