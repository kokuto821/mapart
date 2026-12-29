[package]
name = "mapart"
edition = "v0.13.3"
version = "0.1.0"

[dependencies]
ael = { path = ".gen/ael" }
packs = { path = ".gen/packs" }

[ael]
ignore = ["scripts/**", "vite.config.ts", "vitest.config.ts", "playwright.config.ts", "src/index.css"]
