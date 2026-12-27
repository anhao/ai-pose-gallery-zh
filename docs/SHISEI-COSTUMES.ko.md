# Shisei 중국 역대 복식

[중국어(中文)](SHISEI-COSTUMES.md) | **한국어**

## Shisei 중국 역대 복식

- 출처: [wquguru/shisei](https://github.com/wquguru/shisei), 고정 리비전 `8f61ceab10e45f8d3afd254900903733a0ba76ee`.
- `data/costumes.json` 의 HC류 의상만 가져왔습니다. 후보 60개 중 C007, C014, C015는 이미지가 없어 최종 57벌, 유효 시점 227개입니다. Shisei의 포즈는 가져오지 않았습니다.
- 1차 분류는 현실, 분류는 중국 역대 복식이며 ID는 `shisei-C001` 형식입니다. 한 벌이 카드 한 장이고, 상세 화면에서는 정면, 비스듬한 측면, 측면, 후면 중 실제로 있는 시점을 볼 수 있습니다.
- **Shisei / wquguru · AI 생성 의상 참고 자료 · CC0** 로 표기합니다. 창작 참고용이며 전문적인 역사 복식 복원이 아닙니다.
- 원본 프로젝트의 이미지와 자체 데이터는 CC0 1.0입니다. 고정 버전의 원문 [LICENSE-images](../data/shisei/LICENSE-images)와 [NOTICE](../data/shisei/NOTICE)를 자료와 함께 보존합니다. CC0는 출처 표기를 요구하지 않지만 이 프로젝트는 출처를 표시합니다.
- 원본 w300/w900 WebP를 각각 227장씩, 총 454개 파일, 6,054,726바이트(약 5.77 MiB)를 재인코딩 없이 수록했습니다. 파일별 고정 출처 주소, 크기, SHA-256은 `data/shisei/images-manifest.json` 에 기록되어 있습니다.

## 갱신과 재현

`python scripts/import_shisei_costumes.py` 를 실행하면 네트워크에 접속하지 않고 고정 스냅샷에서 중국어 목록과 매니페스트를 다시 만듭니다. 빠진 이미지가 있으면 `--download-shisei` 를 추가하세요. raw 도메인에 접속할 수 없으면 `--github-cli /path/to/gh` 를 추가해, 로그인된 CLI로 고정 리비전의 같은 파일을 받을 수 있습니다. 이때 토큰을 읽거나 출력하지 않습니다.

의상은 총 1,904벌입니다(기존 실사 1,407, CharaDB 440, 중국 역대 복식 57). 기존 ID는 유지합니다. 레시피에는 selectedView와 호환용 기존 이미지 필드를 저장하므로 이전 레시피도 계속 읽을 수 있습니다. ComfyUI의 의상 노드와 캐릭터 레시피 노드에는 선택 입력 costume_view가 추가되었으며 기본값은 front입니다. 기본값이 아닌 시점이 존재하지 않으면 명확한 오류를 냅니다. 스냅샷을 갱신하기 전에 고정 리비전, 라이선스, 목록 수량을 반드시 검토한 뒤 스크립트의 고정 해시를 갱신하세요.
