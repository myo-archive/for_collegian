# 한글 웹 문서 편집기 v3.1

브라우저에서 사용하는 A4 문서 편집기입니다. 문서 데이터는 현재 브라우저의 localStorage에 저장됩니다.

## 실행

1. Node.js LTS 설치: https://nodejs.org/ko/download
2. 이 폴더에서 터미널 실행
3. 아래 명령 실행

```bash
npm install
npm run dev
```

터미널에 표시되는 `http://localhost:5173` 주소를 브라우저에서 엽니다.

## 포함 기능

- A4 화면, 자동 페이지 수 추정, 여백 및 확대/축소
- 글꼴·크기·굵게·기울임·밑줄·취소선·글자색·형광펜
- 문단 정렬, 목록, 표 및 이미지 삽입
- 기본 문서·업무 보고서·회의록 템플릿
- 제목/본문 자동 저장, JSON 백업 내보내기 및 복원
- PDF 인쇄, DOCX·HTML·HWPX 초안 내보내기
- GitHub Pages 배포 workflow

## 내보내기 주의사항

- PDF는 브라우저 인쇄 기능을 사용하므로 브라우저의 인쇄 설정에 따라 결과가 달라질 수 있습니다.
- DOCX는 HTML 변환 방식입니다. 글꼴, 페이지 나눔, 표/이미지 배치가 원본 화면과 다를 수 있습니다.
- HWPX는 실험적 텍스트 중심 초안입니다. 한컴오피스에서 열림, 표·그림·서식 호환을 검증한 정식 HWPX 내보내기 기능이 아닙니다.
- 자동 페이지 수 표시는 CSS 다단 레이아웃을 이용한 추정치이며, 한글/워드 수준의 문단 단위 페이지네이션은 아닙니다.

## GitHub Pages

저장소의 기본 브랜치를 `main`으로 푸시한 뒤 Settings → Pages → Build and deployment → Source에서 GitHub Actions를 선택합니다.
