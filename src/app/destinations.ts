/**
 * 外部送信先の許可リスト（AEL不変条件 no_own_server）。
 * ここに無い送信先へ位置情報・検索履歴を送ってはならない。
 * CSP（Phase 4）もこの一覧に合わせる。
 */
export const ALLOWED_DESTINATIONS = [
  "https://tiles.openfreemap.org",
  "https://tiles.maps.eox.at",
  "https://cyberjapandata.gsi.go.jp",
  "https://api.openpoiapi.com",
] as const;
