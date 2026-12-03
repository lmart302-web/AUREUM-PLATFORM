/* ========================================
   AUREUM PLATFORM
   Firebase 설정

   Firebase 콘솔 > 프로젝트 설정 > 내 앱(웹) 에 나오는
   firebaseConfig 값으로 아래 4줄을 바꿔 주세요.
   (자세한 순서는 FIREBASE_SETUP.md 참고)

   ※ 이 값은 공개되어도 괜찮은 "주소" 같은 정보예요.
     실제 보안은 로그인과 firestore.rules 가 지켜줍니다.
======================================== */

export const firebaseConfig = {
    apiKey: "AIzaSyCr6CQA0GcnOkt9V_apucVgkYzmeT3A1lw",
  authDomain: "aureum-platform-1b4d9.firebaseapp.com",
  projectId: "aureum-platform-1b4d9",
    appId: "1:1010296606818:web:7b38d6c8163db12ccb413b"
};

/* 값을 채우기 전에는 false → 이 기기 저장 모드로 동작 */
export const isFirebaseConfigured = Object.values(firebaseConfig)
    .every(v => typeof v === "string" && v && !v.startsWith("YOUR_"));
