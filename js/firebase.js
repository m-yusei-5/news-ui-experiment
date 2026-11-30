// Firebase本体
import { initializeApp } from
    "https://www.gstatic.com/firebasejs/13.0.0/firebase-app.js";

// Firebase Authentication
import {
    getAuth,
    signInAnonymously
} from
    "https://www.gstatic.com/firebasejs/13.0.0/firebase-auth.js";

// Firebase Firestore 
import {
    getFirestore,
    doc,
    setDoc,
    serverTimestamp,
    runTransaction
} from
    "https://www.gstatic.com/firebasejs/13.0.0/firebase-firestore.js";


// Firebaseプロジェクトの設定
const firebaseConfig = {
    apiKey: "AIzaSyAMcxJ7m-FnkWAD7oIxwEFgmDS4yi4T_mg",
    authDomain: "news-ui-experiment.firebaseapp.com",
    projectId: "news-ui-experiment",
    storageBucket: "news-ui-experiment.firebasestorage.app",
    messagingSenderId: "137141918081",
    appId: "1:137141918081:web:31bf4f995a10844d1bb080"
};


// Firebaseを初期化
const app = initializeApp(firebaseConfig);


// Authenticationを使用
const auth = getAuth(app);

const db = getFirestore(app);


export async function loginAnonymously() {
    const userCredential = await signInAnonymously(auth);
    return userCredential.user;
}

// 4つのパターンをランダムに並べ替える
function shuffleBlock() {

    const block = [0, 1, 2, 3];

    for (let i = block.length - 1; i > 0; i--) {

        const j = Math.floor(Math.random() * (i + 1));

        [block[i], block[j]] = [block[j], block[i]];
    }

    return block;
}

// ブロックランダム化による実験条件の割り当て
export async function assignPattern(userId) {

    // 割り当て管理用ドキュメント
    const allocationRef = doc(
        db,
        "experiment_config",
        "allocation_main"
    );

    // 参加者ごとの割り当て記録
    const assignmentRef = doc(
        allocationRef,
        "assignments",
        userId
    );

    return await runTransaction(db, async (transaction) => {

        // 既に割り当てられているか確認
        const assignmentSnapshot =
            await transaction.get(assignmentRef);

        if (assignmentSnapshot.exists()) {
            return assignmentSnapshot.data().patternId;
        }

        // 現在の割り当て情報を取得
        const allocationSnapshot =
            await transaction.get(allocationRef);

        if (!allocationSnapshot.exists()) {
            throw new Error("割り当て情報が存在しません");
        }

        const data = allocationSnapshot.data();

        let block = data.block;
        let nextIndex = data.nextIndex;
        let assignedCount = data.assignedCount;

        // 割り当て情報の確認
        if (
            !Array.isArray(block) ||
            block.length !== 4 ||
            ![0, 1, 2, 3].every(p => block.includes(p)) ||
            !Number.isInteger(nextIndex) ||
            nextIndex < 0 ||
            nextIndex > 4 ||
            !Number.isInteger(assignedCount) ||
            assignedCount < 0
        ) {
            throw new Error("割り当て情報が不正です");
        }

        // 4人分の割り当てが終了していたら
        // 新しいブロックを生成する
        if (nextIndex === 4) {

            block = shuffleBlock();
            nextIndex = 0;
        }

        // 今回の参加者のパターンを決定
        const patternId = block[nextIndex];

        // 次の参加者に向けて更新
        transaction.update(allocationRef, {
            block: block,
            nextIndex: nextIndex + 1,
            assignedCount: assignedCount + 1
        });

        // 参加者ごとの割り当てを保存
        transaction.set(assignmentRef, {
            patternId: patternId,
            assignedAt: serverTimestamp()
        });

        return patternId;
    });
}

export async function saveExperimentData() {

    // Firebaseの認証状態の復元を待つ
    await auth.authStateReady();

    // 認証済みユーザーの情報を取得
    const user = auth.currentUser;

    if (!user) {
        throw new Error("認証されていません");
    }

    // sessionStorageから実験ログを取得
    const logs = JSON.parse(
        sessionStorage.getItem("experimentLogs") || "[]"
    );

    // Firestoreに保存するデータ
    const data = {
        participantId: sessionStorage.getItem("participantId"),
        condition: sessionStorage.getItem("condition"),
        logs: logs,
        submittedAt: serverTimestamp()
    };
    // 保存先を指定
    const documentRef = doc(db, "participants_main", user.uid);

    // Firestoreに保存
    await setDoc(documentRef, data);
}