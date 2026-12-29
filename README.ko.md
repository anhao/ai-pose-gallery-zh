# AI 캐릭터 레퍼런스 & 합성 스튜디오 (4-in-1)

[중국어(中文)](README.md) | **한국어**

> **오리지널 캐릭터 카드 1,000장(13개 분류, 정면/측면/후면 3면도 + 투명 마네킹 의상 분해), 포즈 라이브러리(마네킹 1,439장 + 뎁스 맵 1,439장), 의상 라이브러리 3,224벌(Gia 실사 1,407 + Shisei 중국 역대 복식 57벌/227시점 + Gia 애니메이션 1,320 + CharaDB 애니메이션 440), 인물 라이브러리 1,499명을 한데 모았습니다. 합치면 레퍼런스 데이터 7,162건, 로컬 고화질 이미지 14,022장이며 원본 사이트 참고 이미지 1,760장은 별도입니다.** UI는 **중국어 / 영어 / 태국어 / 한국어** 4개 언어로 볼 수 있습니다. **설치가 필요 없는 Remote MCP 서비스(`/mcp`)**, **캐릭터 카드 제작 스튜디오(`/character-studio`)**, **듀얼 모드 AI 캐릭터 합성 스튜디오**, **네이티브 ComfyUI 커스텀 노드 플러그인(`custom_nodes`)** 도 함께 들어 있습니다.

![갤러리 전체 미리보기](docs/preview.jpg)

![오리지널 캐릭터 카드 라이브러리 미리보기(1,000장)](docs/characters.jpg)

![AI 캐릭터 합성 스튜디오 미리보기(캐릭터 카드 모드)](docs/studio.jpg)

<details><summary>모바일 미리보기</summary>

![모바일 미리보기](docs/mobile.jpg)

</details>

**온라인 데모:** <https://ai-pose-gallery.anhao.app/>
**Remote MCP 엔드포인트(설치 없이 바로 연결):** `https://ai-pose-gallery.anhao.app/mcp` (아래 [Remote MCP 연결 가이드](#remote-mcp-연결설치-없이-갤러리-데이터-사용) 또는 웹의 `/mcp-guide` 참고)
**원본 사이트:**
- 포즈 라이브러리(마네킹): <https://ai-pose-gallery.pages.dev/>
- 포즈 뎁스 맵 라이브러리(Depth): <https://ai-pose-depth-gallery.pages.dev/>
- 의상 라이브러리: <https://ai-costume-gallery.pages.dev/>
- 인물 라이브러리: <https://ai-portrait-gallery.pages.dev/>

**원본 갤러리 제작자:** Gia(@giaaibusi) / 애니메이션 의상 제작자: Taki AI([@taki_auto](https://x.com/taki_auto) · [CharaDB](https://charadb-2fi.pages.dev/))
**중국어판 관리자:** Anhao · [X @anhao_ai](https://x.com/anhao_ai)
**GitHub:** <https://github.com/anhao/ai-pose-gallery-zh>

> ⚠️ **면책 조항(필독)**:
> 1. **학습·창작 용도 한정**: 이 프로젝트와 플러그인/워크플로는 **개인 학습, 인체 동작 연구, 합법적인 예술 창작, 기술 교류 용도로만** 제공됩니다. 법규를 위반하는 용도, 불법·음란물 생성, 타인의 정당한 권익 침해(예: 허락받지 않은 실존 인물 얼굴 합성)에 사용하는 것을 엄격히 금지합니다.
> 2. **NSFW 민감 콘텐츠 안내**: 갤러리에는 18+ 성인용 마네킹 포즈와 속옷/섹시 스타일 의상 참고 자료가 일부 포함되어 있습니다. 기본값으로 '안전 모드(SFW)'가 켜져 있어 이런 자료는 숨겨지며 **미성년자의 잠금 해제나 접근을 엄격히 금지합니다**.
> 3. **출처 및 저작권 고지**: 기존 포즈, 현실 의상, 인물 참고 이미지는 원작자 **Gia(@giaaibusi)** 의 공개 사이트에서 가져왔습니다. 애니메이션 의상 440벌은 **Taki AI(@taki_auto)** 의 [CharaDB](https://charadb-2fi.pages.dev/)에서 가져왔습니다([LICENSE](https://github.com/taki-ttt/charadb/blob/main/LICENSE) 참고). 저작권은 각 원작자에게 있습니다. 이 저장소는 중국어 번역을 정리하고 엔지니어링을 학습하기 위한 아카이브이며 갤러리 이미지를 묶어 재판매하는 것을 금지합니다. 규정을 어긴 사용으로 발생하는 모든 법적 책임은 사용자 본인에게 있습니다.

---

## 프로젝트 소개

원본 사이트는 Gia(@giaaibusi)가 공개한 AI 그림용 레퍼런스 갤러리 3종(포즈, 의상, 인물)입니다. 메타데이터가 모두 일본어이고 세 개의 사이트로 나뉘어 있습니다. 이 저장소(v2.0)는 **세 사이트를 하나로 통합하고 전체를 중국어로 번역했으며 AI 캐릭터 합성 스튜디오와 ComfyUI 네이티브 플러그인**을 더했습니다.

1. **4대 레퍼런스 갤러리의 고화질 이미지를 모두 로컬에 보관(14,022장)** — 포즈(마네킹 2,878장 + 뎁스 맵 2,878장), 의상(실사 2,814장 + Shisei 역대 복식 454장), 인물(2,998장)을 전부 미러링했습니다. 여기에 **직접 제작한 오리지널 캐릭터 설정 카드 1,000장**(`1536×1024` 고화질 원본과 썸네일 WebP 총 2,000장)을 추가했습니다. 오프라인에서도 모두 볼 수 있고 정적 호스팅도 됩니다.
2. **중국어·영어·태국어·한국어 메타데이터** — 캐릭터 카드 설정, 동작 체계, 포즈 분류, 의상 스타일, 코디 태그, 인물 구역, 머리 길이와 51가지 세부 헤어스타일은 중국어 원문에 영어/태국어/한국어 표시 레이어를 덧붙여 보여 줍니다. 자동으로 조립되는 이미지 생성 프롬프트는 항상 중국어로만 유지됩니다.
3. **듀얼 모드 AI 캐릭터 합성 스튜디오(Web Studio)** — **React 19 + Tailwind CSS 4 + TypeScript 7 + shadcn/ui + TanStack Router** 로 만든 반응형 멀티 페이지 앱입니다(PC / 태블릿 / 모바일 지원).
   - **`자유 조합(인물 + 의상 + 포즈)`** 과 **`캐릭터 카드 모드(캐릭터 설정 카드 + 포즈, 의상 덧입히기 선택 가능)`** 를 한 번에 전환합니다. 캐릭터 카드 모드에는 캐릭터의 일관성을 유지하는 전용 프롬프트가 들어 있습니다.
   - 생성 바는 화면 하단에, 데스크톱의 결과 영역은 상단에 고정됩니다. 추가 참고 이미지는 드래그, 클립보드 붙여넣기(`Cmd+V` / `Ctrl+V`), URL로 여러 장 넣을 수 있습니다.
   - **AI 이미지 프로토콜 5종에 직접 연결**(Google Gemini, OpenAI GPT Image, 알리바바 클라우드 Bailian Qwen, ByteDance Volcano Ark Doubao, **로컬 ComfyUI**)하며 생성 기록은 **IndexedDB** 로 로컬에 저장됩니다.
4. **네이티브 ComfyUI 커스텀 노드 플러그인(`custom_nodes`)** — 이 저장소 자체가 바로 쓸 수 있는 ComfyUI 플러그인입니다. `ComfyUI/custom_nodes/` 에 `git clone` 하면 ComfyUI 캔버스에 **포즈 / 의상 / 인물 / 3-in-1 캐릭터 레시피** 커스텀 노드 4개가 생기고 **이미지 6,162건을 보면서 고르는 선택 팝업**도 쓸 수 있습니다. 포즈와 레시피 노드는 `use_depth` 로 뎁스 맵을 출력하도록 전환할 수 있어 ControlNet Depth에 바로 연결됩니다.
5. **설치가 필요 없는 Remote MCP 서비스(`/mcp`)** — Cloudflare Workers에서 표준 **Streamable HTTP MCP** 인터페이스로 동작합니다. 외부 AI Agent(Codex / Claude Code / Antigravity / WorkBuddy / Cursor 등)는 6.8 GB 갤러리를 클론하거나 API Key를 준비할 필요 없이 URL 한 줄만 넣으면 됩니다. 연결하면 7,162건 이상의 레퍼런스를 중국어/영어로 검색하고 WebP 썸네일을 보고 이미지 생성 프롬프트를 조립할 수 있습니다.

---

## 핵심 기능

### 1. 4대 레퍼런스 갤러리(캐릭터 카드 / 포즈 / 의상 / 인물)
- **오리지널 캐릭터 카드 라이브러리(`/characters`)** `NEW`: `3:2` 고화질 오리지널 캐릭터 설정 카드 **1,000장**(`1536×1024` WebP, 실사 사진 919장 / 애니메이션 2.5D 일러스트 81장)입니다. 레이아웃은 모두 같습니다. 왼쪽에는 정면/측면/후면 전체 3면도가, 오른쪽에는 투명 마네킹 의상 분해, 소재 클로즈업, 5색 컬러 칩이 들어갑니다. 분류는 **13개**(청순 섹시 핫걸 / 수영복 휴양지룩 / 달콤한 소녀 / 드레스·파티 / 중국풍 우아함 / 도시 오피스 / 힙한 스트리트 / 스위트 고딕 / 판타지 캐릭터 일러스트 / 프렌치 빈티지 / 한일 데일리 / 학교 교복 / 스포츠 캐주얼)입니다. **화풍/성별 필터, 랜덤 섞기, 행운 뽑기, 4개 언어 검색**을 쓸 수 있고 고른 카드는 캐릭터 레시피에 바로 추가됩니다.
- **포즈 라이브러리(`/poses`)**: 체계 4종(전신 1인·스탠더드 / 전신 1인·섹시 / 상반신 1인 / 커플 밀착), 26개 동작 분류, 288개 포즈 그룹, 5가지 시점(정면 / 비스듬한 정면 / 측면 / 후면 / 하이 앵글)으로 구성됩니다. **포즈별 묶어 보기 / 낱장 보기**를 고를 수 있고 카드 안에서 각도를 바꿉니다. **`[ 마네킹 | 뎁스 맵(Depth) ]` 전환**은 미리보기와 다운로드에 모두 적용됩니다.
- **의상 라이브러리(`/costumes`)**: 8개 코디 분류(봄 / 여름 / 가을 / 겨울 / 속옷·잠옷 / 섹시 스타일 / 수영복·휴양 / 파티·드레스), 86개 세부 태그와 영어 프롬프트 키워드.
- **인물 라이브러리(`/portraits`)**: 2개 구역(정면 얼굴 893 / 스타일·분위기 606), 4가지 머리 길이(짧은 머리 / 중간 머리 / 중장발 / 긴 머리), 51가지 세부 헤어스타일로 나뉩니다. **추천 테마 모음**과 **인기 랭킹**으로도 거를 수 있습니다.
- **공통 사용 경험**: 중국어·영어·태국어·한국어 키워드 실시간 검색, 라이트박스에서 고화질 원본 확대·다운로드, '캐릭터 레시피에 추가' 버튼.

### 2. AI 캐릭터 합성 스튜디오(`/studio`)
- **듀얼 모드 참고 이미지 조합**: **`자유 조합(인물 + 의상 + 포즈)`** 과 **`캐릭터 카드 모드(캐릭터 카드 + 포즈)`** 를 자유롭게 전환합니다. 각 모드에서 고른 소재는 따로 유지됩니다. 캐릭터 카드 모드에는 3:2 와이드 메인 슬롯이 있고 카드를 무작위로 바꾸거나 직접 만든 캐릭터 카드를 업로드하거나 의상을 덧입힐 수 있습니다. 이 모드에서는 격자와 분해도가 결과에 섞이지 않게 막는 전용 프롬프트가 자동으로 생성됩니다. 포즈 슬롯에서는 `[ 마네킹 | 뎁스 ]` 를 실시간으로 전환할 수 있습니다. 추가 참고 이미지도 개수 제한 없이 넣을 수 있습니다(업로드, 드래그, 붙여넣기, 이미지 URL).
- **하단 고정 생성 바 & 상단 고정 결과 미리보기**: 생성 바는 화면 하단에, 데스크톱 오른쪽 '생성 결과' 패널은 상단에 고정됩니다. 매개변수나 프롬프트를 바꾼 뒤 언제든 바로 생성하고 결과를 볼 수 있습니다.
- **참고 콜라주 미리보기와 내보내기**: 팝업에서 3-in-1 고화질 참고 콜라주(`1800×1200` Canvas 실시간 합성)를 확인하고 PNG로 내려받을 수 있습니다.
- **12가지 화풍 프리셋 & 중국어로만 된 구조화 프롬프트**: 프리셋은 프리셋 없음(참고 이미지 따르기), 실사 인물 화보, 한일 매거진 화보, 레트로 필름 사진, 2.5D 게임 원화 일러스트, 일본풍 2D 삽화, 신카이 마코토풍 애니메이션 영화, 일본식 흑백 만화 스크린톤, 3D 차세대 캐릭터 렌더링, 3D 아트토이 피규어 질감, 사이버펑크 네온, 캐릭터 설정집 일러스트(순백 배경)의 12가지입니다. 프롬프트는 선택한 소재에 맞춰 자동으로 조립됩니다.
- **AI 이미지 프로토콜 5종과 고급 매개변수**:
  - **Google Gemini**: `gemini-3.1-flash-image-preview`, `gemini-3-pro-image-preview`, `gemini-2.5-flash-image` (종횡비 `aspectRatio`, 해상도 `1K/2K/4K` 지원)
  - **OpenAI GPT Image**: `gpt-image-2.5`, `gpt-image-2`, `gpt-image-1.5`, `gpt-image-1` (`/v1/images/edits` JSON URL 직접 전달 / Multipart 업로드, 크기, 품질, 배경 투명도 지원). 고급 매개변수에서 Images Edits와 Responses는 화면 비율별로 1K / 2K / 4K 프리셋을 고를 수 있으며, 실제 사용 가능한 크기는 모델과 서비스 제공자에 따라 다릅니다. GPT Image 1 계열은 표준 크기를 사용합니다.
  - **알리바바 클라우드 Bailian Qwen**: `qwen-image-3.0-pro`, `qwen-image-2.1-pro`, `qwen-image-2.0-pro`, `qwen-image-edit-plus` (`multimodal-generation` 다중 참고 이미지 입력, 프롬프트 자동 개선 `prompt_extend`, 워터마크 설정 지원)
  - **ByteDance Volcano Ark Doubao**: `doubao-seedream-5-0`, `doubao-seedream-4-5-251128`, `doubao-seedream-4-0-250828`, `doubao-seededit-3-0-i2i-250628` (다중 이미지 융합 `image: [...]`, 2K/4K 해상도 지원)
  - **로컬 ComfyUI 워크플로 엔진**: 3-in-1 콜라주와 인물/의상/포즈 개별 이미지를 로컬 ComfyUI(`/upload/image`)에 자동으로 업로드합니다. 이어서 커스텀 API 워크플로의 플레이스홀더를 채우거나 노드를 자동 인식해 `/prompt` 큐에 제출하고 완성된 이미지를 가져옵니다. 범용 `.api.json` 워크플로 템플릿을 가져오거나 내보낼 수도 있습니다.
- **페이지를 옮겨도 계속되는 백그라운드 생성 & IndexedDB 기록**: 페이지를 전환해도 진행 중인 생성 요청이 끊기지 않습니다. 결과는 `localStorage` 용량 제한을 피해 브라우저 IndexedDB에 자동 저장됩니다. 기록에서 프롬프트를 재사용하거나 원본을 다운로드할 수 있습니다.
- **일괄 생성**: 프롬프트 아래에서 1, 2, 4, 8장 중 선택합니다. 모든 이미지는 시작 시점의 참고 이미지, 프롬프트, 매개변수를 사용하며 차례로 제출되고 각각 저장됩니다. 현재 이미지가 끝난 뒤 남은 작업을 일시 중지하거나 취소할 수 있고, 실패하면 해당 이미지를 직접 재시도한 뒤 이어갈 수 있습니다. 페이지를 새로 고치면 아직 제출하지 않은 큐는 비워지며, 확인 대기 중인 PixAI와 ComfyUI 작업은 기존 복구 절차를 따릅니다.

> 로컬 ComfyUI 3장 합성(Qwen Image Edit 2509)의 모델 목록, 워크플로 설명, 로컬 실행 방법은 [docs/comfyui-local.ko.md](docs/comfyui-local.ko.md)를 참고하세요.

> API를 가져온 뒤 동적으로 생기는 고급 매개변수, 설정집 참고 이미지 업로드, 선택적 표시 선언은 [ComfyUI 워크플로 고급 매개변수](docs/comfyui-workflow-parameters.ko.md)를 참고하세요.

> WebSocket 실시간 진행률, HTTP 폴백, 새로 고침 후 복구는 [ComfyUI 작업 연결과 복구](docs/comfyui-task-tracking.ko.md)를 참고하세요.

### 2.5 캐릭터 카드 제작 스튜디오(`/character-studio`) `NEW`
- **전문 캐릭터 설정 카드 레이아웃 4종**: 의상 세트 참고 카드(`3:2`, 왼쪽 3면도 + 오른쪽 투명 마네킹 의상 분해와 5색 컬러 칩), 흰 배경 6컷(`16:9`, 텍스트 없음), 회색 스튜디오 4컷(`3:2`, 텍스트 없음), 클래식 설정표(`4:3`, 캐릭터 프로필 + 신장 비율 3면도 + 디테일 패널).
- **텍스트만으로 창작 & 참고 이미지를 3면도로 변환**: 참고 이미지 없이 텍스트만으로 새 캐릭터를 만들 수 있습니다. 인물 이미지를 3면도 설정 카드로 바꿀 수도 있습니다. 이미지는 업로드 / 드래그 / `Ctrl+V` / 레시피의 인물·의상 불러오기로 최대 4장까지 넣습니다.
- **스타일 프리셋 8종 + 카드 1,000장 기반 무작위 영감 + 실시간 중국어/영어 프롬프트**: `/settings` 에 설정한 GPT Image / Gemini / Qwen / Doubao API를 그대로 사용합니다. Key가 없어도 구조화된 프롬프트를 복사해 쓸 수 있습니다.
- **'내 캐릭터 카드' 로컬 기록 + 합성 스튜디오로 보내 포즈 잡기**: 결과는 브라우저 IndexedDB에 자동 저장됩니다. 클릭하면 `/studio` 캐릭터 카드 모드로 불러와 포즈를 바꿔 가며 계속 생성할 수 있습니다.

### 3. ComfyUI 네이티브 커스텀 노드 플러그인(`comfyui_plugin/`)
이 저장소를 `ComfyUI/custom_nodes/ai-pose-gallery-zh` 에 클론하면 ComfyUI 캔버스 우클릭 메뉴의 **「AI 캐릭터 3-in-1 참고 이미지」** 아래에 노드 4개가 추가됩니다. ComfyUI 설정에서 언어를 한국어로 바꾸면 노드 이름, 입력·출력 이름, 선택 팝업이 한국어로 표시됩니다. 그 외 언어에서는 중국어로 표시됩니다. `resize_mode` 와 `style_preset` 의 옵션 값은 워크플로 호환성을 위해 중국어 그대로이며, 마우스를 올리면 한국어 설명이 나옵니다.
- **포즈 참고 이미지(`PoseGalleryNode`)**: `포즈 이미지(IMAGE)`, `이미지 ID`, `포즈 프롬프트` 출력(`use_depth` 스위치로 마네킹/뎁스 맵 전환)
- **의상 참고 이미지(`CostumeGalleryNode`)**: `의상 이미지(IMAGE)`, `이미지 ID`, `중국어 의상 설명`, `영어 의상 프롬프트` 출력
- **인물 참고 이미지(`PortraitGalleryNode`)**: `인물 이미지(IMAGE)`, `이미지 ID`, `인물 헤어스타일 설명` 출력
- **3-in-1 캐릭터 합성 레시피(`CharacterRecipeNode`)**: 노드 하나로 `인물 이미지`, `의상 이미지`, `포즈 이미지(use_depth 전환 지원)`, `3-in-1 콜라주`와 자동 조립된 `중국어 합성 프롬프트`, `영어 합성 프롬프트`를 함께 출력합니다. **이미지 6,162건을 보면서 고르는 선택 팝업(🌗 뎁스 맵 미리보기 스위치 포함)** 이 있고 노드 안에서도 썸네일을 실시간으로 미리 볼 수 있습니다.

### 4. UI 언어: 중국어(기본값) / 영어 / 태국어 / 한국어
- 페이지 오른쪽 위의 국기 버튼으로 **중국어 / 영어 / 태국어 / 한국어** 를 전환합니다. 선택은 브라우저 `localStorage` 에 저장됩니다. 처음 방문하면 브라우저 언어에 따라 자동 선택됩니다(`th*` → 태국어, `en*` → 영어, `ko*` → 한국어, 그 외는 모두 중국어).
- 중국어가 기본 언어이며 데이터는 바뀌지 않습니다. 영어 / 태국어 / 한국어는 덧붙는 표시 레이어일 뿐입니다. UI 문구는 `src/i18n/locales/` 에 있습니다. 데이터 라벨(캐릭터 카드 이름/제목/헤어스타일/코디 요약, 포즈 이름, 의상 이름, 분류, 태그, 색상 등)은 `data/i18n/<lang>/` 에 있으며 기존 id로 색인합니다. 번역되지 않은 내용은 자동으로 중국어로 표시됩니다.
- 이미지 모델에 보내는 프롬프트는 UI 언어와 관계없이 항상 원본 데이터를 사용하며, 안전 모드(SFW) 규칙도 그대로입니다.

---

## 데이터 규모

| 갤러리 | 분류 / 체계 | 레코드 수 | 로컬 이미지 파일 수 |
| --- | --- | ---: | ---: |
| **오리지널 캐릭터 카드(Character)** | 청순 섹시 핫걸 (110) · 수영복 휴양지룩 (110) · 달콤한 소녀 (110) · 드레스·파티 (105) · 중국풍 우아함 (95) · 도시 오피스 (70) · 힙한 스트리트 (70) · 스위트 고딕 (65) · 판타지 캐릭터 일러스트 (65) · 프렌치 빈티지 (55) · 한일 데일리 (50) · 학교 교복 (50) · 스포츠 캐주얼 (45) | 1,000 | 2,000장(썸네일 `.webp` + `1536×1024` 원본 `.webp`) |
| **포즈(Pose 마네킹)** | 전신 스탠더드 (365) · 전신 섹시 (399) · 상반신 (400) · 커플 밀착 (275) | 1,439 | 2,878장(썸네일 `.jpg` + 원본 `.png`) |
| **포즈 뎁스 맵(Pose Depth)** | 포즈 ID 1,439건과 일대일 대응(`POSE-DB-02`) | 1,439(색인 공유) | 2,878장(썸네일 `.webp` + 원본 `.webp`) |
| **의상(Gia 실사)** | 봄 (215) · 여름 (254) · 가을 (244) · 겨울 (253) · 속옷·잠옷 (199) · 섹시 (140) · 수영복 (54) · 드레스 (48) | 1,407 | 2,814장(썸네일 `.webp` + 원본 `.webp`) |
| **중국 역대 복식(Shisei)** | 상나라부터 청나라까지의 복식(정면 / 비스듬한 측면 / 측면 / 후면 등 다중 시점) | 57(227시점) | 454장(썸네일 `.webp` + 원본 `.png`) |
| **애니메이션 의상(Gia 애니메이션)** | 봄 · 여름 · 가을 · 겨울 · 속옷·잠옷 · 섹시 · 수영복 · 드레스 | 1,320 | 원본 사이트 핫링크, 저장소와 배포 패키지에 이미지 미포함 |
| **애니메이션 의상(CharaDB)** | 15개 분류, 중국어 이름과 원본 Danbooru 태그 | 440 | 원본 사이트 핫링크, 저장소와 배포 패키지에 이미지 미포함 |
| **인물(Portrait)** | 정면 얼굴 (893) · 스타일·분위기 (606) / 짧은 머리 (727) · 중간 머리 (376) · 중장발 (260) · 긴 머리 (136) | 1,499 | 2,998장(썸네일 `.webp` + `1600×2000` 원본 `.webp`) |
| **합계** | **4대 갤러리 전체 중국어·영어·태국어·한국어 색인(캐릭터 설정 카드 + 마네킹/뎁스 듀얼 뷰 포함)** | **7,162** | **14,022장** |

---

## Remote MCP 연결(설치 없이 갤러리 데이터 사용)

이 사이트는 공개된 읽기 전용 **Remote MCP(Model Context Protocol · Streamable HTTP)** 서비스를 운영하며 API Key는 필요 없습니다. 외부 AI 클라이언트와 Agent가 **7,162건 이상의 캐릭터 카드 / 포즈 / 의상 / 인물** 데이터와 고화질 이미지 링크를 직접 검색할 수 있습니다. 여러 이미지를 참고하는 생성 프롬프트도 자동으로 조립할 수 있습니다.

- **온라인 엔드포인트**: `https://ai-pose-gallery.anhao.app/mcp` (`/api/mcp` 도 호환)
- **로컬 개발 엔드포인트**: `http://localhost:5173/mcp` (`pnpm dev` 실행 시 자동 마운트)
- **전송 프로토콜**: 무상태 Streamable HTTP(MCP `2025-11-25` / `2025-06-18` / `2025-03-26` / `2024-11-05` 호환), CORS 지원
- **기본 보안 정책**: **SFW 안전 모드**가 기본으로 켜져 있습니다(18+ 포즈와 의상 숨김). 검색은 중국어/영어로 하며 모든 도구는 읽기 전용입니다(`readOnlyHint: true`).

### 1. 주요 Agent 도구 연결 설정

#### 1) Codex(OpenAI Codex CLI / App / IDE)

```bash
codex mcp add ai-pose-gallery --url https://ai-pose-gallery.anhao.app/mcp
```

또는 `~/.codex/config.toml` 에 직접 작성합니다.

```toml
[mcp_servers.ai-pose-gallery]
url = "https://ai-pose-gallery.anhao.app/mcp"
```

#### 2) Claude Code

```bash
claude mcp add --transport http ai-pose-gallery https://ai-pose-gallery.anhao.app/mcp
```

#### 3) Antigravity

`~/.gemini/config/mcp_config.json` 에 작성합니다(또는 클라이언트 오른쪽 위 **… → MCP Servers** 에서 추가).

```json
{
  "mcpServers": {
    "ai-pose-gallery": {
      "url": "https://ai-pose-gallery.anhao.app/mcp"
    }
  }
}
```

#### 4) WorkBuddy

사이드바의 **커넥터 → 사용자 지정 커넥터** 의 mcp.json 편집기에서 추가하거나 `~/.workbuddy/mcp.json` 에 작성합니다(프로젝트 단위는 `.workbuddy/mcp.json`).

```json
{
  "mcpServers": {
    "ai-pose-gallery": {
      "type": "http",
      "url": "https://ai-pose-gallery.anhao.app/mcp"
    }
  }
}
```

> **주의**: `type` 은 반드시 `http` 로 적어야 합니다(Streamable HTTP 엔드포인트). WorkBuddy는 `streamableHttp` 표기를 인식하지 못하며, 잘못 적으면 오류 없이 무시되어 커넥터 목록에 표시되지 않습니다.
> `~/.workbuddy/mcp.json` 을 직접 편집한 경우에는 **WorkBuddy를 완전히 종료한 뒤 다시 실행**하거나(또는 패널 편집기에서 한 번 저장) 해야 설정을 다시 불러옵니다. 항목이 나타나면 '신뢰'를 눌러 활성화하세요.

#### 5) Cursor / Windsurf / Cherry Studio / Claude Desktop / 일반 클라이언트

MCP JSON 설정에 다음을 추가합니다.

```json
{
  "mcpServers": {
    "ai-pose-gallery": {
      "url": "https://ai-pose-gallery.anhao.app/mcp"
    }
  }
}
```

> Claude Desktop은 **Settings → Connectors → Add custom connector** 에 `https://ai-pose-gallery.anhao.app/mcp` 를 붙여 넣으면 됩니다(OAuth나 API Key 불필요).

#### `curl` 로 빠르게 확인하기

```bash
# 1. 서비스 메타 정보와 도구 목록 확인
curl -s https://ai-pose-gallery.anhao.app/mcp

# 2. 도구 호출: 중국풍 치파오 캐릭터 카드 검색 (검색어는 중국어 또는 영어)
curl -s -X POST https://ai-pose-gallery.anhao.app/mcp \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "search_characters",
      "arguments": { "query": "旗袍", "limit": 3 }
    }
  }'
```

### 2. 사용 가능한 도구(8 Tools)

| 도구 이름 | 기능 | 주요 매개변수 |
| --- | --- | --- |
| `get_gallery_stats` | 4대 갤러리 총수, 캐릭터 카드 13개 분류, 포즈 체계/시점, 의상 출처, 51가지 헤어스타일 목록 조회 | 없음 |
| `search_characters` | 3:2 오리지널 캐릭터 설정 카드 1,000장을 중국어/영어로 검색해 원본/썸네일 URL과 의상 컬러 칩 반환 | `query`, `category`, `style`, `gender`, `random`, `limit`, `include_preview` |
| `search_poses` | 5시점 포즈 이미지 1,439장을 중국어/영어로 검색(마네킹과 Depth 뎁스 맵 링크를 함께 반환) | `query`, `system`, `category`, `angle`, `use_depth`, `include_nsfw`, `include_preview` |
| `search_costumes` | 현실/애니메이션 의상 3,224벌(Gia / Shisei / CharaDB) 검색, 영어 키워드와 출처 라이선스 포함 | `query`, `tier`, `source`, `category`, `include_nsfw`, `include_preview` |
| `search_portraits` | CC0 1.0 인물 1,499장과 51가지 헤어스타일 참고 자료 검색 | `query`, `hairstyle`, `hair_length`, `featured_only`, `popular_only`, `include_preview` |
| `get_item_detail` | `type` + `id` 로 단일 항목의 고화질 상세 정보, 같은 그룹의 전체 시점 링크, 기본 WebP 미리보기 이미지 조회 | `type`, `id`, `use_depth`, `include_image` |
| `compose_character_recipe` | '캐릭터 카드 + 포즈' 또는 '인물 + 의상 + 포즈'의 참고 이미지 URL(순서 고정)과 여러 이미지를 참고하는 생성 프롬프트를 한 번에 구성 | `character_id`, `portrait_id`, `costume_id`, `pose_id`, `use_depth`, `style_preset`, `lang`, `random` |
| `build_character_sheet_prompt` | 레이아웃 4종(`outfit` 3:2 / `lineup` 16:9 / `studio` 3:2 / `classic` 4:3)으로 2K 캐릭터 카드 프롬프트 생성 | `template`, `lang`, `style`, `base_character_id`, `appearance`, `outfit`, `reference_count` |

> 💡 **멀티모달 이미지 보기**: `search_*` 에 `include_preview: true` 를 전달하거나(한 번에 WebP 썸네일 최대 4장) `get_item_detail` 에서 `include_image: true` 를 유지하세요. 그러면 비전을 지원하는 클라이언트가 참고 이미지를 직접 보고 고를 수 있습니다.

### 3. Resources와 Prompts

- **Resources**: `gallery://stats`, `gallery://categories`, `gallery://templates`, 그리고 동적 템플릿 `gallery://item/{type}/{id}`
- **Prompts**: `compose-character-prompt`(장면에 맞춰 이미지를 고르고 생성 레시피 조립), `design-character-sheet`(2K 3면도 캐릭터 설정 카드 프롬프트 작성 안내)

### 4. 연결한 뒤 AI에게 이렇게 물어보세요

- *"ai-pose-gallery에서 중국풍 치파오 캐릭터 카드 3장을 미리보기와 함께 찾고, 뒤돌아보며 선 포즈의 Depth 뎁스 맵을 하나 골라서 GPT Image에 바로 보낼 수 있는 중국어 프롬프트와 참고 이미지 링크를 만들어 줘."*
- *"현실 의상 + 정면 앉은 포즈 + CC0 짧은 머리 인물을 무작위로 조합하고 영어 이미지 생성 프롬프트를 줘."*
- *"`char_001` 의 배색을 참고해서 `studio` 3:2 회색 스튜디오 4컷 레이아웃으로 2K 캐릭터 설정 카드용 영어 프롬프트를 써 줘."*

---

## ComfyUI에서 사용하기(두 가지 방식)

### 방식 A: ComfyUI 네이티브 플러그인으로 설치(ComfyUI 캔버스에서 이미지 선택)

추가 Python 의존성을 설치할 필요가 없습니다(ComfyUI에 포함된 `torch`, `numpy`, `Pillow`, `aiohttp` 를 그대로 사용).

```bash
cd /path/to/ComfyUI/custom_nodes
git clone --depth 1 https://github.com/anhao/ai-pose-gallery-zh.git
```

ComfyUI를 다시 시작한 뒤:
1. 캔버스 빈 곳을 우클릭 → **노드 추가** → **AI 캐릭터 3-in-1 참고 이미지**를 선택합니다.
2. **「AI 캐릭터 합성 레시피 (3-in-1 Recipe)」** 또는 포즈 / 의상 / 인물 개별 노드를 고릅니다.
3. 노드의 **「🎨 3-in-1 이미지 선택기 열기」** 버튼이나 노드의 썸네일을 클릭합니다. 팝업에서 분류, 시점, 머리 길이로 필터링하거나 한국어·중국어로 검색할 수 있습니다. 선택한 항목은 노드에 바로 채워지고 `IMAGE` 텐서와 중국어/영어 프롬프트로 출력됩니다.

### 방식 B: 웹 합성 스튜디오에서 로컬 ComfyUI API에 직접 연결

온라인 웹(또는 로컬 `pnpm dev`)에서 이미지를 고르고 내 컴퓨터의 ComfyUI로 생성하려면:
1. 로컬 ComfyUI를 실행합니다.
   - **ComfyUI Desktop**: 기본 주소는 `http://127.0.0.1:8000` 입니다. 온라인 웹에서 직접 연결하려면 설정에서 교차 출처(CORS)를 허용하세요.
   - **포터블 / 소스 버전**: 기본 주소는 `http://127.0.0.1:8188` 이며, 실행할 때 CORS 인수를 추가합니다.
     ```bash
     python main.py --enable-cors-header "*"
     ```
2. 스튜디오의 **API 설정** 페이지에서 **로컬 ComfyUI** 로 전환하고 연결을 확인합니다.
   - 온라인 웹은 기본으로 `http://127.0.0.1:8000`(ComfyUI Desktop 기본 포트)을 사용합니다. 로컬 `pnpm dev` 는 동일 출처 프록시 `/comfy` 를 사용하므로 CORS 설정이 필요 없습니다. 프록시는 `COMFYUI_URL`(기본값 `http://127.0.0.1:8000`)로 요청을 전달합니다.
   - `8188` 포트의 포터블/소스 버전이라면 API 설정에서 `http://127.0.0.1:8188` 로 바꾸거나, 로컬 개발 시 `COMFYUI_URL=http://127.0.0.1:8188 pnpm dev` 로 실행하세요. 연결 확인을 누르면 현재 주소, `8000`, `8188` 을 차례로 자동 탐색합니다.
3. ComfyUI에서 `워크플로 -> 내보내기 (API)` 로 저장한 `.json` 파일을 바로 가져올 수 있습니다. 플레이스홀더는 `{{prompt}}`, `{{seed}}`, `{{width}}`, `{{height}}`, `{{composite_image}}`, `{{portrait_image}}`, `{{costume_image}}`, `{{pose_image}}` 를 지원합니다. 플레이스홀더가 없으면 `CLIPTextEncode` / `KSampler` / `LoadImage` 노드를 자동으로 매칭합니다. 합성 스튜디오에서 내장 범용 워크플로 템플릿을 내보낼 수도 있습니다.

---

## 기술 스택과 디렉터리 구조

- **프런트엔드 프레임워크**: React 19.3 + TypeScript 7.0 + Vite 8 (Rolldown)
- **라우팅과 상태**: TanStack Router + TanStack Query + IndexedDB 로컬 저장소
- **스타일과 컴포넌트**: Tailwind CSS 4.3 + shadcn/ui (Radix UI) + Lucide Icons
- **ComfyUI 플러그인**: Python (`aiohttp` + `Pillow` + `torch`) + LiteGraph Frontend Extension
- **코드 품질**: Oxlint + Oxfmt

```text
.
├── __init__.py             # ComfyUI 커스텀 노드 플러그인 진입점 (NODE_CLASS_MAPPINGS / WEB_DIRECTORY)
├── comfyui_plugin/         # ComfyUI 네이티브 플러그인 모듈
│   ├── nodes.py            # 포즈 / 의상 / 인물 / 3-in-1 캐릭터 레시피 노드 4개 구현
│   ├── routes.py           # ComfyUI PromptServer 로컬 카탈로그와 이미지 정적 서비스 라우트
│   └── web/                # 캔버스 노드 썸네일 미리보기와 시각적 이미지 선택 팝업 (extension.js / ko.js / style.css)
├── src/
│   ├── components/         # 공용 컴포넌트, AppLayout 반응형 내비게이션, GalleryLightbox, RecipeDock
│   ├── routes/             # 페이지 라우트: 개요(index), 캐릭터 카드(characters), 포즈(poses), 의상(costumes), 인물(portraits), 합성 스튜디오(studio), 캐릭터 카드 제작 스튜디오(character-studio), MCP 연결(mcp-guide), 설정(settings), 가이드(guide)
│   ├── i18n/               # UI 다국어 (중국어 기본, en / th / ko 추가; locales/ 는 UI 문구)
│   ├── services/           # 5대 AI 이미지 프로토콜 클라이언트 (aiGenerator.ts)와 Canvas 콜라주 합성 (canvasComposer.ts)
│   ├── store/              # 전역 레시피, 생성 상태, IndexedDB 기록 관리 (studioStore.tsx)
│   ├── lib/                # 데이터 로더 (dataLoader.ts)와 IndexedDB 유틸리티 (idbStorage.ts)
│   └── types/              # 갤러리 데이터 구조와 5대 AI 프로토콜 타입 정의 (gallery.ts)
├── functions/
│   ├── api/proxy.ts        # Cloudflare Pages Functions / Workers 동일 출처 CORS 프록시 (/api/proxy)
│   ├── api/mcp.ts          # Cloudflare Pages Functions / Workers MCP 진입점 (/mcp & /api/mcp)
│   └── mcp/                # Remote MCP 핵심 검색 엔진, 프롬프트 엔진, Streamable HTTP 프로토콜 서비스
├── worker.ts               # Cloudflare Workers 진입점 (정적 리소스 ASSETS + /mcp + /api/proxy 라우트)
├── wrangler.jsonc          # Cloudflare Workers 설정 파일
├── data/
│   ├── character-roster.json / character-zh.json # 오리지널 캐릭터 카드 설정표 & 갤러리 색인 (1,000건)
│   ├── pose.json / pose-zh.json                 # 포즈 원본 데이터 & 중국어 데이터 (1,439건)
│   ├── costume.json / costume-zh.json           # 의상 원본 데이터 & 중국어 데이터 (1,407건)
│   ├── portrait.json / portrait-zh.json         # 인물 원본 데이터 & 중국어 데이터 (1,499건)
│   ├── meta-zh.json / *-meta-zh.json            # 4대 갤러리 중국어 분류 메타데이터와 인기 랭킹
│   ├── i18n/en/ · i18n/th/ · i18n/ko/           # 영어 / 태국어 / 한국어 데이터 라벨 (characters / poses / costumes / terms, 기존 id로 색인)
│   └── translations.csv                         # 일본어⇄중국어 번역 대조표
├── thumbs/                 # 썸네일 디렉터리 (포즈 루트 + depth/ + costume/ + portrait/ + character/)
├── img/                    # 고화질 원본 디렉터리 (포즈 루트 + depth/ + costume/ + portrait/ + character/)
├── locales/ko/             # ComfyUI 노드 한국어 번역 (ComfyUI 공식 커스텀 노드 i18n 형식)
├── scripts/
│   ├── generate_characters.py # 오리지널 캐릭터 카드 일괄 생성, WebP 압축, 색인 구축 (이어받기 지원)
│   ├── download.py         # 4개 사이트 병렬 다운로더 (DATASET=all|pose|depth|costume|portrait 지원)
│   ├── i18n.py             # 일본어→중국어 사전과 인물 헤어스타일/의상 태그 매핑
│   ├── apply_translation.py# *-zh.json 순수 중국어 데이터와 검색 색인 생성
│   ├── verify.py           # 로컬 이미지 무결성 검사 (존재 여부 / 크기 / 파일 헤더)
│   └── build.sh            # Cloudflare 배포 디렉터리 dist/ 빌드
├── skills/                 # Claude Code / Agent용 포즈·의상·인물 검색 스킬 패키지
├── README.md               # 중국어 문서
└── README.ko.md            # 한국어 문서
```

---

## 로컬 개발과 빌드

**Node.js 20+** 와 **pnpm** 이 필요합니다.

```bash
# 1. 의존성 설치
pnpm install

# 2. 로컬 개발 서버 실행 (기본 http://localhost:5173)
pnpm dev

# 3. 타입 검사 + 프로덕션 빌드 + 코드 규칙 검사
pnpm build && pnpm lint
```

### 데이터·이미지 관리 스크립트(Python 3)

```bash
# 원본 사이트 이미지 내려받기/보충 (이미 있는 파일은 건너뛰며 이어받기 지원)
python3 scripts/download.py
WORKERS=64 python3 scripts/download.py   # 동시 실행 스레드 수 조정

# scripts/i18n.py 사전을 수정한 뒤 중국어 JSON 다시 생성
python3 scripts/apply_translation.py

# 오리지널 캐릭터 카드 일괄 생성/보충 (이어받기와 ID 지정 재생성 지원)
LINKAI_API_KEY="sk-..." python3 scripts/generate_characters.py --model gpt-image-2.6-cf --concurrency 8
python3 scripts/generate_characters.py --index-only   # 로컬 이미지로 character-zh.json만 다시 구축

# 모든 이미지 파일의 무결성 검사
python3 scripts/verify.py
```

---

## Cloudflare에 배포하기(Workers / Pages)

이 프로젝트에는 [wrangler.jsonc](wrangler.jsonc)와 [worker.ts](worker.ts)가 들어 있습니다. **Cloudflare Workers(정적 Assets + `/api/proxy` 동일 출처 프록시 포함)** 와 **Cloudflare Pages** 어느 쪽으로든 배포할 수 있습니다. 배포 디렉터리 `dist/` 는 총 약 `1.3 GB`, 파일 약 `14,079` 개이고 모든 단일 파일이 `2 MB` 미만입니다. Cloudflare 무료 플랜 제한(단일 파일 ≤ 25 MiB, 파일 수 ≤ 20,000)을 충족합니다.

> 💡 **커스텀 프록시 도메인 허용 목록(선택)**: `/api/proxy` 는 기본으로 공식 AI API 도메인 5종을 허용하며 알리바바 클라우드 Bailian(Qwen)이나 Volcano Ark(Doubao)로 전환하면 자동으로 켜집니다. 서버 프록시를 거쳐 직접 운영하는 중계 서버로 요청을 보내려면 Cloudflare 환경 변수 또는 `wrangler.jsonc` 의 `vars.PROXY_ALLOWED_ORIGINS` 에 허용할 출처를 쉼표로 구분해 설정하세요. 정확한 도메인과 와일드카드 하위 도메인을 지원합니다(예: `https://api.example.com,https://*.openai.com`).

### 방법 1: Cloudflare Workers 자동/명령줄 배포(권장, 내장 `/api/proxy` 로 Qwen/Doubao CORS 해결)

```bash
# 1. 프런트엔드와 정적 리소스 디렉터리 dist/ 빌드
bash scripts/build.sh

# 2. 로컬 또는 미리보기 환경에서 검증
npx wrangler versions upload

# 3. Cloudflare Workers에 정식 배포
npx wrangler deploy
```

Cloudflare Dashboard에서 GitHub를 연결해 Workers를 자동 빌드하는 경우:
- **Build command**: `bash scripts/build.sh`
- **Deploy command**: `npx wrangler deploy`

### 방법 2: Cloudflare Pages 배포

1. Cloudflare Dashboard 로그인 → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
2. 이 저장소 선택 → 프로덕션 브랜치 `main`
3. 빌드 설정:

   | 항목 | 값 |
   | --- | --- |
   | Framework preset | `None` (또는 `Vite`) |
   | Build command | `bash scripts/build.sh` |
   | Build output directory | `dist` |

---

## Agent 스킬(Skills)

`skills/` 에는 AI Agent가 포즈, 의상, 인물 레퍼런스를 검색할 때 쓰는 `SKILL.md` 형식의 스킬 9개가 있습니다. 기존 스킬의 `references/catalog.csv` 는 **상대 경로**(`../../img/…`)로 이 저장소의 `img/` 를 가리킵니다. 애니메이션 의상 스킬은 원본 사이트 URL을 사용해 이미지를 중복 저장하지 않습니다.

| 스킬 | 이미지 수 | 범위 |
| --- | ---: | --- |
| `pose-reference-standard` | 365 | 전신 1인·스탠더드 |
| `pose-reference-upper` | 400 | 상반신 1인 |
| `pose-reference-sexy` | 399 | 전신 1인·섹시(18+) |
| `pose-reference-couple` | 275 | 커플 밀착(18+) |
| `pose-reference-all` | 1,439 | 모든 포즈 |
| `costume-reference` | 1,068 | 의상: 사계절·파티/드레스·수영복/휴양(아이템 / 색상 / 영어 키워드 검색) |
| `costume-reference-anime` | 440 | CharaDB 애니메이션 의상, 온라인 참고 이미지, 별도 출처 제한 적용 |
| `costume-reference-sexy` | 339 | 의상: 속옷·잠옷·섹시 스타일(18+) |
| `portrait-reference` | 1,499 | 인물: 정면 얼굴·스타일/분위기, 머리 길이 / 51가지 헤어스타일로 검색 |

```bash
git clone --depth 1 https://github.com/anhao/ai-pose-gallery-zh.git ~/ai-pose-gallery-zh
mkdir -p ~/.claude/skills
for d in ~/ai-pose-gallery-zh/skills/*-reference*; do ln -s "$d" ~/.claude/skills/; done
```

기존 스킬은 상대 경로로 `img/` 를 읽으므로 복사하지 말고 **심볼릭 링크**로 연결하고 저장소 전체를 유지하세요. `costume-reference-anime` 은 원본 사이트 URL을 사용하고 이미지를 저장하지 않으며 별도의 출처 제한이 적용됩니다. 여러 레퍼런스를 조합할 때는 각 출처의 조건을 모두 지켜야 합니다.

---

## 애니메이션 의상(CharaDB)

**Taki AI([@taki_auto](https://x.com/taki_auto))** 의 [CharaDB](https://charadb-2fi.pages.dev/) 공개판 의상 **440벌**을 추가했습니다. 의상 페이지와 ComfyUI 이미지 선택기 모두 **`[ 전체 | 현실 | 애니메이션 ]`** 1차 분류, 15개 2차 분류, 아이템·색상 태그로 필터링할 수 있습니다. 검색은 중국어 이름, 영어 Danbooru 태그, 번호로 할 수 있습니다.

- **온라인 원본 로드**: 이 저장소에는 중국어 번역과 태그 메타데이터(`data/costume-anime-zh.json`)만 수록하고 이미지는 원본 사이트에서 직접 불러옵니다. 저장소와 함께 배포하지 않습니다. 이는 [원작자 LICENSE](https://github.com/taki-ttt/charadb/blob/main/LICENSE)(태그는 CC0, 이미지는 참고 용도로만 사용 가능하며 재배포 금지, 실존 인물·미성년자 관련 용도 금지)에 따른 것입니다.
- **데이터 갱신 스크립트**:
  ```bash
  python3 scripts/import_charadb.py
  ```

## 면책 조항 및 저작권 고지(Disclaimer)

> 이 절은 이해를 돕기 위한 번역입니다. 내용이 다를 경우 [중국어 원문](README.md)이 우선합니다.

1. **합법적 이용과 학습 용도(불법 이용 엄금)**
   - 이 프로젝트(프런트엔드 스튜디오, ComfyUI 플러그인, 워크플로 템플릿, Agent 스킬 포함)는 **개인 학습, 인체 구조 연구, 그림 동작 참고, 기술 교류 용도로만** 제공됩니다.
   - **이 프로젝트를 불법적인 용도로 사용하는 것을 엄격히 금지합니다.** 음란물의 생성·제작·유포, 폭력·테러 콘텐츠, 허위·불법 정보, 당사자의 명시적 허락 없이 실존 인물 사진을 이용한 얼굴 교체/딥페이크(Deepfake) 등 타인의 초상권, 사생활, 명예를 침해하는 행위가 포함되며 이에 한정되지 않습니다.
   - 이 스튜디오는 순수 프런트엔드/로컬 도구입니다. 모든 AI 이미지 생성 요청은 사용자가 직접 설정한 클라우드 API나 사용자 컴퓨터의 ComfyUI 환경에서 실행되며, 플랫폼은 사용자가 업로드한 이미지나 생성 결과를 수집하거나 저장하지 않습니다. **업로드한 소재와 생성한 콘텐츠에 대한 모든 법적 책임은 사용자에게 있으며, 이 저장소의 작성자와 기여자는 사용자의 부적절하거나 불법적인 행위에 책임지지 않습니다.**
2. **NSFW(18+) 민감 콘텐츠**
   - 갤러리에는 일러스트레이터와 창작자가 인체 동작·빛과 그림자를 연습할 수 있도록 성인용 3D 마네킹 포즈(전신 1인·섹시, 커플 밀착)와 섹시/속옷 의상 참고 자료가 일부 포함되어 있습니다.
   - 사이트와 플러그인은 기본으로 **'안전 모드(SFW)'** 를 켜서 위 분류를 숨깁니다. **만 18세 미만 미성년자가 안전 모드를 끄거나 관련 콘텐츠에 접근하는 것을 엄격히 금지합니다.**
3. **데이터 출처와 저작권 귀속**
   - 이 저장소의 기존 포즈(`ai-pose-gallery.pages.dev`), 의상(`ai-costume-gallery.pages.dev`), 인물(`ai-portrait-gallery.pages.dev`, CC0 1.0) 이미지와 원본 데이터의 저작권은 원작자 **Gia(@giaaibusi)** 에게 있습니다.
   - 새로 추가한 **오리지널 캐릭터 설정 카드 1,000장**(`img/character/`, `thumbs/character/`, `data/character-zh.json`)은 이 프로젝트가 AI로 직접 생성한 오리지널 자산입니다. 레이아웃은 오픈소스 프로젝트 [sleepy-character-studio](https://github.com/sleepy-zone/sleepy-character-lab/tree/main/skills/sleepy-character-studio)의 의상 세트 참고 카드 아이디어를 참고했습니다. 이 카드도 마찬가지로 개인 학습과 합법적인 예술 창작 참고용으로만 제공되며 묶어서 재판매하는 것을 금지합니다.
   - 이 저장소는 중국어 현지화 번역과 프런트엔드 엔지니어링 실습을 위한 아카이브이며 원본 이미지에 어떠한 권리도 주장하지 않습니다. **누구든 이 저장소의 이미지를 추출해 상업적으로 재판매하거나 유료로 배포하는 것을 엄격히 금지합니다.** 원작자가 미러 아카이브에 이의가 있다면 관리자에게 연락해 주세요. 즉시 처리하겠습니다.
4. **오픈소스 라이선스**
   - 프런트엔드 앱 코드(`src/`), ComfyUI 플러그인(`comfyui_plugin/`), 데이터 처리 스크립트(`scripts/`)는 [MIT 라이선스](LICENSE)로 공개됩니다. 이 라이선스는 `img/`, `thumbs/`, `data/` 의 이미지와 원본 데이터에는 **적용되지 않습니다**.
