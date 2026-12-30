import ael
import ael.impl
import ael.ref

# MapArt core invariants (2026-12-29 draft).
# Only core invariants and module boundaries live here; feature specs stay
# in the requirements / technical specification documents.

ael.Invariant("attribution_always_visible") {
    category = "safety"
    title = "Attribution always visible"
    statement = "The attribution control (compact info icon) is rendered at all times in every mode, in front of the sheet, and one tap always reveals the attribution text for every visible source; no UI path removes the control. Attribution is also embedded in exported PNG posters."
    scope = [ref.component("components"), ref.component("export")]
}

ael.Invariant("no_own_server") {
    category = "safety"
    title = "No own server, allowlisted destinations only"
    statement = "Location and search history never leave the device except to allowlisted external services: OpenFreeMap tiles, EOX Sentinel-2 cloudless 2016 tiles, GSI aerial photo tiles, and the OpenPOI API. No analytics, no error reporting, no own server."
    scope = [ref.component("app"), ref.component("search"), ref.component("map"), ref.component("photo")]
}

ael.Invariant("mode_switch_carries_state") {
    category = "consistency"
    title = "Mode switch carries center, zoom, and selection"
    statement = "Switching between art mode and map mode preserves center, zoom, bearing, pitch, and the selected place, because both modes render the same single MapLibre instance."
    scope = [ref.component("app"), ref.component("map")]
}

ael.Invariant("partial_failure_isolation") {
    category = "consistency"
    title = "External failure disables only the broken feature"
    statement = "If an external API or tile source fails, only that feature shows a retryable error; map display, art rendering, and export keep working."
    scope = [ref.component("search"), ref.component("map"), ref.component("art"), ref.component("photo")]
}

ael.Invariant("shared_url_restores_state") {
    category = "consistency"
    title = "Shared URL restores the artwork"
    statement = "Opening a shared URL restores center, zoom, mode, color theme, photo source, transform, and strength. Invalid parameters fall back per field instead of failing the whole app."
    scope = [ref.component("app"), ref.component("art"), ref.component("photo")]
}

ael.Decision("art_photo_independent") {
    title = "Art and photo modules stay independent"
    statement = "The art and photo modules must not depend on each other; shared state flows through the app store."
    rationale = "Keeps the two rendering paths replaceable and prevents shader code from coupling to theme logic."
    governs = [ref.component("art"), ref.component("photo")]
}

ael.Decision("app_is_single_source_of_truth") {
    title = "AppState is the single source of truth"
    statement = "URL and device-local storage are projections of AppState; reverse flow happens only at initialization and popstate. Feature modules do not import the app store's internals beyond its public interface. The composition root (src/app/App.tsx, src/main.tsx) may import components and map; no other app module may."
    rationale = "One state path keeps mode switching, sharing, and restore consistent."
    governs = [ref.component("app"), ref.component("components")]
}

ael.Component("app") {
    title = "App"
    statement = "AppState store, URL synchronization, device-local storage."
    preserves = [ref.invariant("no_own_server"), ref.invariant("mode_switch_carries_state"), ref.invariant("shared_url_restores_state")]
}

ael.Component("map") {
    title = "Map"
    statement = "Single MapLibre instance, mode presentation switching, attribution wiring."
    preserves = [ref.invariant("no_own_server"), ref.invariant("mode_switch_carries_state"), ref.invariant("partial_failure_isolation")]
}

ael.Component("art") {
    title = "Art"
    statement = "Color themes, layer mapping, mutation, custom theme editing."
    forbids = [ael.Forbid(ref.component("photo")) { per = [ref.decision("art_photo_independent")] }]
    preserves = [ref.invariant("partial_failure_isolation"), ref.invariant("shared_url_restores_state")]
}

ael.Component("photo") {
    title = "Photo"
    statement = "Satellite and aerial photo sources, shader color transforms, spectral indices."
    forbids = [ael.Forbid(ref.component("art")) { per = [ref.decision("art_photo_independent")] }]
    preserves = [ref.invariant("no_own_server"), ref.invariant("partial_failure_isolation"), ref.invariant("shared_url_restores_state")]
}

ael.Component("search") {
    title = "Search"
    statement = "OpenPOI client, suggestions, place details, client-side distance sorting."
    preserves = [ref.invariant("no_own_server"), ref.invariant("partial_failure_isolation")]
}

ael.Component("export") {
    title = "Export"
    statement = "PNG poster generation with caption and embedded attribution."
    preserves = [ref.invariant("attribution_always_visible")]
}

ael.Component("draw") {
    title = "Draw"
    statement = "Terra Draw adapter boundary and GeoJSON data model only; no drawing UI in MVP."
}

ael.Component("components") {
    title = "Components"
    statement = "Shared UI: footer tabs, bottom sheet, search bar, attribution display."
    preserves = [ref.invariant("attribution_always_visible")]
}

impl.Bind(ref.component("app")) {
    owns = [impl.glob("src/app/**"), impl.glob("src/main.tsx")]
}

impl.Bind(ref.component("map")) {
    owns = [impl.glob("src/map/**")]
}

impl.Bind(ref.component("art")) {
    owns = [impl.glob("src/art/**")]
}

impl.Bind(ref.component("photo")) {
    owns = [impl.glob("src/photo/**")]
}

impl.Bind(ref.component("search")) {
    owns = [impl.glob("src/search/**")]
}

impl.Bind(ref.component("export")) {
    owns = [impl.glob("src/export/**")]
}

impl.Bind(ref.component("draw")) {
    owns = [impl.glob("src/draw/**")]
}

impl.Bind(ref.component("components")) {
    owns = [impl.glob("src/components/**")]
    code = [impl.symbol("Attribution", "src/components/Attribution.tsx")]
}

impl.Bind(ref.invariant("attribution_always_visible")) {
    verified_by = [impl.symbol("attributionAlwaysVisible", "tests/invariants.test.ts")]
}

impl.Bind(ref.invariant("no_own_server")) {
    verified_by = [impl.symbol("noOwnServerDestinations", "tests/invariants.test.ts")]
}

impl.Bind(ref.invariant("mode_switch_carries_state")) {
    verified_by = [impl.symbol("modeSwitchCarriesState", "tests/invariants.test.ts")]
}

impl.Bind(ref.invariant("partial_failure_isolation")) {
    verified_by = [impl.symbol("partialFailureIsolation", "tests/invariants.test.ts")]
}

impl.Bind(ref.invariant("shared_url_restores_state")) {
    verified_by = [impl.symbol("sharedUrlRestoresState", "tests/invariants.test.ts")]
}
