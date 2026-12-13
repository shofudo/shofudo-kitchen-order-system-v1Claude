// Firebase 接続設定（ホール画面 index.html と厨房画面 kitchen.html の共通設定）
//
// 検証用と本番用を切り替えるときは、このファイルだけを書き換えてください。
// ※ apiKey は公開しても問題のない値です（データの保護はセキュリティルールで行います）。
// ※ このファイルを書き換えたら、sw.js の CACHE_VERSION も必ず上げてください
//    （上げないと、端末に古い設定が残ったままになることがあります）。

// ===== 本番用（restaurant-order-system-8855a） =====
export const firebaseConfig = {
    apiKey: "AIzaSyAoyApbQzAlSYsM1MBDPZ68I5EaJ3M_yE8",
    authDomain: "restaurant-order-system-8855a.firebaseapp.com",
    databaseURL: "https://restaurant-order-system-8855a-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "restaurant-order-system-8855a",
    storageBucket: "restaurant-order-system-8855a.firebasestorage.app",
    messagingSenderId: "695114713080",
    appId: "1:695114713080:web:de13ca2e7e448e92fb380d"
};
