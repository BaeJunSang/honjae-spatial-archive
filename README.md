# 혼재 HONJAE — Spatial Archive

2026 뉴미디어콘텐츠과 졸업전시 「.ZIP」 TEAM OFFLIMITS 부스(경기아트센터 갤러리, 2026.11.26–29)를 실측 치수로 재현한 3D 공간 아카이브.

- 사이트: https://baejunsang.github.io/honjae-spatial-archive/
- 부스 6,754 × 6,309 mm (42.61㎡). 근거: 팀별 공간배치도 v2.0, 테크라이더 v5, 현장 사진 (11.25–11.28).
- 빌드 도구 없음. `index.html` + `app.js`(UI·카메라) + `booth.js`(3D 모델) + `data.js`(존 카드·운영 데이터 단일 원천). three.js 0.170 (jsDelivr).

## 로컬 실행

```bash
python -m http.server 8765    # http://localhost:8765/
```

## 수정

- 존 카드 문구·좌표·카메라: `data.js` → `node tools/check_data.mjs` 로 검사 (사진 파일 존재, 좌표 범위, 링크).
- 설치물 위치·크기: `booth.js`.
- 스크린샷 검증: `uv run --with playwright python tools/shoot.py` (시점 7종 + 존 이동, 콘솔 오류 있으면 실패).

## 미디어 다시 만들기

원본은 저장소에 넣지 않는다. 원본 위치를 인자로 준다.

```bash
uv run --with pillow --with pymupdf --with numpy python tools/prepare_media.py \
  --bible "C:/Users/tkstk/Documents/혼재_전시바이블" \
  --photos "<03_혼재 부스 zip을 푼 폴더>/03_혼재 부스" \
  --trailers "<drive-download-20261126T005055Z-1-001.zip 을 푼 폴더>"
```

- 원본: 전시 바이블 폴더(인쇄 PDF, 플레이 영상), `Downloads/03_혼재 부스-20261213T181003Z-1-001.zip`(현장 사진), `Downloads/drive-download-20261126T005055Z-1-001.zip`(트레일러 3종).
- 행잉 현수막 텍스처는 인쇄 원본이 없어 사진 DSC_5602에서 원근 보정해 추출 (`BANNERS` 좌표).
- 사진은 관람객 얼굴이 식별되지 않는 컷만 쓴다.
