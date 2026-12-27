# 로컬 ComfyUI 3장 합성(Qwen Image Edit 2509)

[중국어(中文)](comfyui-local.md) | **한국어**

인물(이미지 1: 얼굴과 정체성) + 의상(이미지 2: 스타일, 소재, 색상) + 포즈(이미지 3: 동작과 구도) → 합성 인물 이미지 한 장.

## 필요한 모델(ComfyUI 공식 Comfy-Org/Qwen-Image_ComfyUI 저장소)

| 용도 | 파일 | 디렉터리 | 크기 |
| --- | --- | --- | --- |
| 디퓨전 모델 | `qwen_image_edit_2509_fp8_e4m3fn.safetensors` | `models/diffusion_models` 또는 `models/unet` | 20.4 GB |
| 텍스트/비전 인코더 | `qwen_2.5_vl_7b_fp8_scaled.safetensors` | `models/text_encoders` | 9.4 GB |
| VAE | `qwen_image_vae.safetensors` | `models/vae` | 254 MB |
| 4스텝 가속 LoRA(2509 전용) | `Qwen-Image-Edit-2509-Lightning-4steps-V1.0-bf16.safetensors` | `models/loras` | 850 MB |

커스텀 노드는 필요 없습니다. ComfyUI 0.3.60 이상의 내장 노드만으로 동작합니다(0.43.0에서 실측).

## 워크플로

`src/workflows/qwen_image_edit_2509_3img.api.json`(API 형식이라 바로 `POST /prompt` 로 보낼 수 있습니다. 합성 스튜디오의 '.json 내보내기'로도 받을 수 있습니다).

- `UNETLoader → LoraLoaderModelOnly(Lightning) → ModelSamplingAuraFlow(shift=3) → CFGNorm → KSampler(4스텝, cfg=1, euler/simple)` 구성으로 공식 템플릿과 같습니다.
- 세 이미지를 모두 `TextEncodeQwenImageEditPlus` 에 넣습니다(시각 언어 이해, 프롬프트에서 '图1/图2/图3'으로 지칭).
- **인물과 의상만** `ReferenceLatent` 를 통해 픽셀 수준 참고로 사용합니다. 포즈 이미지는 의미를 이해하는 데만 씁니다.
  실측 결과, 선화 마네킹 포즈 이미지까지 픽셀 참고로 넣으면 마네킹의 관절 구체와 분할선이 결과에 그대로 옮겨집니다.
- 출력 크기는 포즈 이미지 비율에 맞춰 약 1 MP로 조정됩니다(노드 10의 `megapixels`).
- cfg=1에서는 네거티브 프롬프트가 적용되지 않으므로 '텍스트/워터마크 없음' 같은 요구 사항은 포지티브 프롬프트에 적습니다.

이전 Qwen-Image 2.1 프리셋도 남아 있지만 2.1 모델을 따로 설치해야 합니다. 합성 스튜디오는 제출 전에 누락된 모델 파일을 검사해 목록으로 보여 줍니다.

## 로컬 실행

```bash
corepack pnpm install
corepack pnpm dev
```

http://localhost:5173/studio 를 열고 API 프로토콜에서 '로컬 ComfyUI'를 선택합니다.
로컬에서 실행할 때 ComfyUI 주소는 `/comfy`(기본값)로 둡니다. Vite가 `/comfy/*` 를 동일 출처로 `http://127.0.0.1:8000` 에 프록시하므로
ComfyUI의 `--enable-cors-header` 를 바꿀 필요가 없습니다. ComfyUI가 다른 포트를 쓴다면 다음과 같이 실행하세요.

```bash
COMFYUI_URL=http://127.0.0.1:8188 corepack pnpm dev
```

프록시 없이 직접 연결하려면 ComfyUI 실행 인수에 `--enable-cors-header "<웹페이지의 출처>"` 가 필요합니다. 이 인수에는 출처를 하나만 지정할 수 있습니다.

## VRAM과 속도(RTX 4070 SUPER 12 GB / RAM 32 GB 실측)

- 첫 생성은 모델 로드를 포함해 약 50초, 이후에는 장당 약 25~30초가 걸립니다.
- 20 GB의 fp8 모델은 VRAM 12 GB를 넘지만 ComfyUI가 일부를 자동으로 RAM에 오프로드하므로 따로 설정할 필요가 없습니다.
- 8 GB 그래픽카드에서는 노드 10의 `megapixels` 를 0.6으로 낮추고 GPU를 쓰는 다른 프로그램을 종료하세요. VRAM이 부족하면 합성 스튜디오가 안내를 표시하고 `/free` 를 호출해 VRAM을 비웁니다.

## 알려진 제한

- 일부 시드에서는 모서리에 의미 없는 '로고' 글자가 생길 수 있습니다. 시드를 바꿔 다시 생성하세요.
- 의상 이름과 이미지가 다르면(예: 이름은 '데님'인데 이미지는 핑크색) 이미지를 우선하지만 매번 정확하다고 보장할 수는 없습니다.
