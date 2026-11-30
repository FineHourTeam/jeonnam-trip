// 계정 repository — 약관 동의 기록(users/{uid} 문서의 consent)과 계정 삭제(회원 탈퇴).
// 탈퇴: 내 코스·공유본·보관함(users/{uid} 하위)과 동의 기록을 지운 뒤 로그인 계정을 지운다.
// 다른 사람이 이미 복사한 코스는 그 사람 것이라 남는다. 규칙 대조(firestore.rules): trips·shares는 소유자 list·delete,
// users/{uid}와 그 하위(**)는 본인 read·write — 규칙 변경 없이 클라이언트에서 읽고 쓰고 지울 수 있다. 사용자 업로드 Storage 파일은 없다.
import { deleteUser, GoogleAuthProvider, reauthenticateWithPopup, type User } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type DocumentReference,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { COL } from "@/shared/domain";
import { CONSENT_VERSION } from "../lib/legal";
import { isRecentLogin, KAKAO_UID_PREFIX } from "../lib/login";

/** 필수 동의(만 14세 이상·약관·개인정보)를 한 적이 있는지 — 동의한 약관 버전이 남아 있으면 true */
export async function hasConsented(uid: string): Promise<boolean> {
  const snap = await getDoc(doc(db, COL.users, uid));
  const consent: unknown = snap.data()?.consent;
  return typeof consent === "object" && consent !== null && "version" in consent;
}

/** 필수 동의를 기록한다 — 동의한 약관 버전과 서버 시각 */
export async function saveConsent(uid: string): Promise<void> {
  await setDoc(
    doc(db, COL.users, uid),
    { consent: { version: CONSENT_VERSION, agreedAt: serverTimestamp() } },
    { merge: true },
  );
}

/** 최근 로그인이 아니라서 다시 로그인한 뒤 삭제해야 한다 (카카오는 팝업 재인증이 없어 다시 로그인으로 안내) */
export class RecentLoginRequiredError extends Error {
  constructor() {
    super("다시 로그인한 뒤 삭제할 수 있어요.");
    this.name = "RecentLoginRequiredError";
  }
}

async function ensureRecentLogin(user: User): Promise<void> {
  const { authTime } = await user.getIdTokenResult();
  if (isRecentLogin(authTime, Date.now())) return;
  if (user.uid.startsWith(KAKAO_UID_PREFIX)) throw new RecentLoginRequiredError();
  await reauthenticateWithPopup(user, new GoogleAuthProvider());
}

export async function deleteMyAccount(): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new RecentLoginRequiredError();
  await ensureRecentLogin(user);

  const uid = user.uid;
  const refs: DocumentReference[] = [];
  for (const col of [COL.trips, COL.shares]) {
    const snap = await getDocs(query(collection(db, col), where("ownerUid", "==", uid)));
    refs.push(...snap.docs.map((d) => d.ref));
  }
  for (const sub of [COL.savedPlaces, COL.customPlaces, COL.snsLinks]) {
    refs.push(...(await getDocs(collection(db, COL.users, uid, sub))).docs.map((d) => d.ref));
  }
  refs.push(doc(db, COL.users, uid)); // 동의 기록 (없는 문서를 지워도 오류가 나지 않는다)
  // 배치 한도(500) 안쪽으로 나눠 지운다
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    for (const r of refs.slice(i, i + 400)) batch.delete(r);
    await batch.commit();
  }

  try {
    await deleteUser(user);
  } catch (err) {
    // 확인 뒤에도 시간이 지나 막히면 다시 로그인해 한 번 더 누르면 된다 (남은 데이터는 이미 지워졌다)
    if ((err as { code?: string }).code === "auth/requires-recent-login") {
      throw new RecentLoginRequiredError();
    }
    throw err;
  }
}
