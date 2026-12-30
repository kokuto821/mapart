import { Attribution } from "../components/Attribution";
import { Footer } from "../components/Footer";
import { PhotoBadge } from "../components/PhotoBadge";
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
      <PhotoBadge />
      <Attribution />
      <Footer />
      <Sheet />
    </main>
  );
}
