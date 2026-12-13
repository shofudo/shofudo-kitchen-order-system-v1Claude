// 【検証用のひな形】このファイルは画面からは読み込まれません。
//
// 使い方（くわしくは docs/検証手順.md）：
//   1. 検証用に用意した「別のフォルダ（コピー）」の中で作業する
//   2. 下の「ここに…」の部分を、Firebase管理画面に表示される検証用プロジェクトの値に書き換える
//   3. このファイルの中身を、コピー側の firebase-config.js にまるごと貼り付ける
//
// ⚠️ 検証用の値を入れた firebase-config.js を、このリポジトリ（本番）にコミットしないでください。

// ===== 検証用（例：fudotaki-order-test） =====
export const firebaseConfig = {
    apiKey: "ここに検証用の apiKey",
    authDomain: "ここに検証用の authDomain",
    databaseURL: "ここに検証用の databaseURL",
    projectId: "ここに検証用の projectId",
    storageBucket: "ここに検証用の storageBucket",
    messagingSenderId: "ここに検証用の messagingSenderId",
    appId: "ここに検証用の appId"
};

// 検証では、まず false（移行モード）で試し、そのあと true も試す
export const DEVICE_CHECK_STRICT = false;
