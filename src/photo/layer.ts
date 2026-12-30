import {
  BaseShaderTiledLayer,
  RemoteTileTextureManager,
} from "maplibre-gl-shader-layer";
import type { TransformId } from "./photo";
import { type PHOTO_SOURCES, TRANSFORMS } from "./photo";

type PhotoSourceDef = (typeof PHOTO_SOURCES)[number];

/**
 * 写真シェーダーレイヤー（遅延読み込み対象。three.js を含むため
 * 初期バンドルには入れず、写真表示時にだけ import する）。
 * 変換切替は uniform のみで、タイル再取得はしない（技術仕様書 §5）。
 * 指数の式は Awesome Spectral Indices カタログから転記:
 *   ExG = 2G - R - B / NGRDI = (G - R) / (G + R) / RGBVI = (G^2 - R*B) / (G^2 + R*B)
 */
const FRAG = `
precision highp float;
precision highp int;
uniform sampler2D u_texture;
uniform float u_mode;
uniform float u_strength;
uniform float u_opacity;
uniform float u_hasTexture;
in vec2 v_uv;
out vec4 fragColor;
vec3 ramp(float t) {
  vec3 c1 = vec3(0.16, 0.10, 0.35);
  vec3 c2 = vec3(0.10, 0.55, 0.45);
  vec3 c3 = vec3(0.98, 0.90, 0.25);
  return t < 0.5 ? mix(c1, c2, t * 2.0) : mix(c2, c3, (t - 0.5) * 2.0);
}
vec3 hueRotate(vec3 col, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  mat3 m = mat3(
    0.299 + 0.701 * c + 0.168 * s, 0.587 - 0.587 * c + 0.330 * s, 0.114 - 0.114 * c - 0.500 * s,
    0.299 - 0.299 * c - 0.328 * s, 0.587 + 0.413 * c + 0.035 * s, 0.114 - 0.114 * c + 0.292 * s,
    0.299 - 0.300 * c + 1.250 * s, 0.587 - 0.588 * c - 1.050 * s, 0.114 + 0.886 * c - 0.203 * s
  );
  return clamp(col * m, 0.0, 1.0); // GLSL mat3は列優先のため転置して掛ける
}
void main() {
  if (u_hasTexture < 0.5) {
    fragColor = vec4(0.0, 0.0, 0.0, 0.0);
    return;
  }
  vec4 tex = texture(u_texture, v_uv);
  vec3 col = tex.rgb;
  int mode = int(u_mode + 0.5);
  if (mode == 1) {
    // 赤外線風: 植生（緑）を赤く寄せる
    vec3 ir = vec3(tex.g * 1.15, tex.r * 0.55, tex.b * 0.75);
    col = mix(tex.rgb, ir, u_strength);
  } else if (mode == 2) {
    // 版画: ポスタリゼーション
    float steps = mix(24.0, 4.0, u_strength);
    col = mix(tex.rgb, floor(tex.rgb * steps + 0.5) / steps, step(0.001, u_strength));
  } else if (mode == 3) {
    col = hueRotate(tex.rgb, u_strength * 3.14159265);
  } else if (mode == 4) {
    float g = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    col = mix(tex.rgb, vec3(g), u_strength);
  } else if (mode == 5) {
    float exg = 2.0 * tex.g - tex.r - tex.b;
    col = mix(tex.rgb, ramp(clamp(exg * 0.5 + 0.5, 0.0, 1.0)), u_strength);
  } else if (mode == 6) {
    float denom = tex.g + tex.r;
    float v = denom == 0.0 ? 0.0 : (tex.g - tex.r) / denom;
    col = mix(tex.rgb, ramp(clamp(v * 0.5 + 0.5, 0.0, 1.0)), u_strength);
  } else if (mode == 7) {
    float denom = tex.g * tex.g + tex.r * tex.b;
    float v = denom == 0.0 ? 0.0 : (tex.g * tex.g - tex.r * tex.b) / denom;
    col = mix(tex.rgb, ramp(clamp(v * 0.5 + 0.5, 0.0, 1.0)), u_strength);
  }
  fragColor = vec4(col, tex.a * u_opacity);
}`;

export class PhotoShaderLayer extends BaseShaderTiledLayer {
  private readonly pattern: string;
  private mode = 0;
  private strength = 1;
  private readonly texManager = new RemoteTileTextureManager();

  constructor(id: string, source: PhotoSourceDef) {
    super(id, {
      minZoom: source.minZoom,
      maxZoom: source.maxZoom,
      // 衛星z14超は拡大ぼやけ表示、航空z14未満は出さない（衛星へフォールバック）
      showBeyondMaxZoom: true,
      showBelowMinZoom: false,
    });
    this.pattern = source.tileUrlPattern;
  }

  setTransform(transform: TransformId, strength: number): void {
    this.mode = TRANSFORMS.find((t) => t.id === transform)?.mode ?? 0;
    this.strength = strength;
  }

  protected onSetTileShaderParameters() {
    return {
      fragmentShader: FRAG,
      uniforms: {
        u_texture: { value: null },
        u_mode: { value: this.mode },
        u_strength: { value: this.strength },
        u_hasTexture: { value: 0 },
      },
      transparent: true,
    };
  }

  protected async onTileUpdate(
    tileIndex: { z: number; x: number; y: number },
    material: {
      uniforms: {
        u_texture: { value: unknown };
        u_hasTexture: { value: unknown };
        u_mode: { value: unknown };
        u_strength: { value: unknown };
      };
    },
  ): Promise<void> {
    // uniformはawait前に同期更新する（描画フレームに間に合わせる）
    material.uniforms.u_mode.value = this.mode;
    material.uniforms.u_strength.value = this.strength;
    const tex = await this.texManager
      .getTextureFromUrlPattern(tileIndex, this.pattern)
      .catch(() => null);
    // テクスチャ到着が地図のidle後だと描画フレームが来ず空白になる
    // （z11空白現象の正体）。新規テクスチャのときだけ再描画を要求する。
    if (tex && material.uniforms.u_texture.value !== tex) {
      this.map?.triggerRepaint();
    }
    material.uniforms.u_texture.value = tex;
    material.uniforms.u_hasTexture.value = tex ? 1 : 0;
  }

  override onRemove(): void {
    // ベース実装は未実装。GPUリソースとmap参照を解放する
    this.renderer?.dispose();
    (this as unknown as { map?: unknown }).map = undefined;
  }
}
