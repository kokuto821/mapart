import { Attribution } from "../components/Attribution";
import { Footer } from "../components/Footer";
import { SearchBar } from "../components/SearchBar";
import { Sheet } from "../components/Sheet";
import { MapView } from "../map/MapView";

export default function App() {
  return (
    <main className="relative h-dvh w-full overflow-hidden">
      <MapView />
      <SearchBar />
      <Attribution />
      <Footer />
      <Sheet />
    </main>
  );
}
