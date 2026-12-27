export function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("FileGuardDB", 1);

    request.onupgradeneeded = function (event) {
      const database = event.target.result;

      if (!database.objectStoreNames.contains("snapshots")) {
        database.createObjectStore("snapshots", {
          keyPath: "id",
        });
      }
    };

    request.onsuccess = function (event) {
      resolve(event.target.result);
    };

    request.onerror = function () {
      reject(request.error);
    };
  });
}

export function saveSnapshot(db,snapshot) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("snapshots", "readwrite");

    const store = transaction.objectStore("snapshots");

    transaction.oncomplete = function () {
      resolve();
    };

    transaction.onabort = function () {
      reject(transaction.error || new Error("Save transaction aborted"));
    };

    store.add(snapshot);
  });
}

export function getAllSnapshots(db) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("snapshots", "readonly");

    const store = transaction.objectStore("snapshots");

    const request = store.getAll();

    transaction.oncomplete = function () {
      resolve(request.result);
    };

    transaction.onabort = function () {
      reject(transaction.error || new Error("Read transaction aborted"));
    };
  });
}

export function deleteSnapshotFromDB(db,id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("snapshots", "readwrite");

    const store = transaction.objectStore("snapshots");

    transaction.oncomplete = function () {
      resolve();
    };

    transaction.onabort = function () {
      reject(transaction.error || new Error("Delete transaction aborted"));
    };

    store.delete(id);
  });
}
