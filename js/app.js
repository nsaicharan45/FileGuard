import { generateHash } from "./hashing.js";
import { MAX_SNAPSHOT_TEXT_BYTES } from "./config.js";
import { findDuplicateName, verifyFiles } from "./verification.js";
import {
  openDatabase,
  saveSnapshot,
  getAllSnapshots,
  deleteSnapshotFromDB,
} from "./database.js";
import { readTextForDiff, computeLineDiff } from "./text-diff.js";
import {
  downloadFile,
  exportSnapshot,
  validateImportSnapshot,
  generateVerificationReport,
} from "./transfer.js";

const fileInput = document.getElementById("fileInput");
const fileList = document.getElementById("fileList");
const clear = document.querySelectorAll(".clear");
const clearbtn = document.querySelector("#clearbtn");
const processing = document.getElementById("processing");
const aboutfiles = document.getElementById("aboutfiles");
const snapshotName = document.getElementById("snapshotName");
const snapshotList = document.getElementById("snapshotList");
const savedSnapshots = document.getElementById("savedSnapshots");
const verificationResults = document.getElementById("verificationResults");
const importInput = document.getElementById("importInput");
const dropZone = document.getElementById("dropZone");
const storeText = document.getElementById("storeText");

let selectedFiles = [];
const snapshots = [];
let currentFiles = [];
let db;

async function processFiles(inputFiles) {
  if (fileInput.disabled) {
    return;
  }
  currentFiles = Array.from(inputFiles);

  clearVerification();
  fileList.innerHTML = "";
  aboutfiles.innerHTML = "";

  selectedFiles = [];

  const files = currentFiles;
  let totalsize = 0;
  let processingSucessful = false;
  clear.forEach((element) => {
    element.classList.toggle("hide", files.length === 0);
  });

  snapshotbtn.disabled = true;

  if (files.length === 0) {
    return;
  }

  clearbtn.disabled = true;
  fileInput.disabled = true;

  processing.classList.remove("hide");

  try {
    const duplicate = findDuplicateName(files);

    if (duplicate !== null) {
      throw new Error(`Duplicate filename: ${duplicate}`);
    }

    for (let i = 0; i < files.length; i++) {
      processing.textContent =
        "Processing file " + (i + 1) + " of " + files.length + "...";
      const file = files[i];

      const buffer = await file.arrayBuffer();

      const hash = await generateHash(buffer);

      const textContent = readTextForDiff(file, buffer);

      selectedFiles.push({
        name: file.name,
        size: file.size,
        hash: hash,
        lastModified: file.lastModified,
        ...(textContent !== undefined ? { textContent } : {}),
      });

      const li = document.createElement("li");

      const size = (file.size / 1024).toFixed(2);

      li.textContent = file.name + " - " + size + "KB.";

      const hashElement = document.createElement("p");
      hashElement.textContent = "SHA-256: " + hash;
      hashElement.classList.add("hash");

      li.appendChild(hashElement);

      const copybtn = document.createElement("button");
      copybtn.textContent = "Copy Hash";
      copybtn.classList.add("copy-btn");
      li.appendChild(copybtn);

      fileList.appendChild(li);
      copybtn.addEventListener("click", async function () {
        try {
          await navigator.clipboard.writeText(hash);
          copybtn.textContent = "Copied!";
          setTimeout(function () {
            copybtn.textContent = "Copy Hash";
          }, 1500);
        } catch (error) {
          alert("Failed to copy Hash");
        }
      });
      totalsize = totalsize + file.size;
    }

    const sizeoffiles = document.createElement("p");
    sizeoffiles.textContent =
      "Total Size: " + (totalsize / 1024).toFixed(2) + "KB";
    const numoffiles = document.createElement("p");
    numoffiles.textContent = "Files Selected: " + files.length;
    aboutfiles.appendChild(sizeoffiles);
    aboutfiles.appendChild(numoffiles);

    processingSucessful = true;
  } catch (error) {
    console.log(error);

    selectedFiles = [];
    fileList.innerHTML = "";
    aboutfiles.innerHTML = "";
    alert("Unable to process files: " + error.message);
  } finally {
    processing.classList.add("hide");

    fileInput.disabled = false;
    clearbtn.disabled = false;

    snapshotbtn.disabled = !processingSucessful;
  }
}

function displaySnapshots() {
  snapshotList.innerHTML = "";

  savedSnapshots.textContent = `Saved Snapshots: ${snapshots.length}`;

  if (snapshots.length === 0) {
    const message = document.createElement("p");
    message.textContent = "No snapshots saved yet.";

    message.classList.add("empty-message");
    snapshotList.appendChild(message);
    return;
  }

  for (let i = 0; i < snapshots.length; i++) {
    const snapshot = snapshots[i];

    const card = document.createElement("div");
    card.classList.add("snapshotcard");

    const title = document.createElement("h3");
    title.textContent = snapshot.name;

    const date = document.createElement("p");
    date.textContent =
      "Created: " + new Date(snapshot.createDate).toLocaleString();

    const count = document.createElement("p");
    count.textContent = "Files: " + snapshot.fileCount;

    const size = document.createElement("p");
    size.textContent =
      "Total Size: " + (snapshot.totalSize / 1024).toFixed(2) + " KB.";

    card.appendChild(title);
    card.appendChild(date);
    card.appendChild(count);
    card.appendChild(size);

    const actions = document.createElement("div");

    actions.classList.add("snapshot-actions");

    card.appendChild(actions);

    const viewBtn = document.createElement("button");
    viewBtn.textContent = "View Files";
    actions.appendChild(viewBtn);

    const verifyBtn = document.createElement("button");
    verifyBtn.textContent = "Verify Files";
    verifyBtn.classList.add("verify-btn");
    actions.appendChild(verifyBtn);

    const exportBtn = document.createElement("button");
    exportBtn.textContent = "Export JSON";
    exportBtn.classList.add("export-btn");
    actions.appendChild(exportBtn);
    exportBtn.addEventListener("click", () => {
      exportSnapshot(snapshot);
    });

    verifyBtn.addEventListener("click", () => {
      if (fileInput.disabled) {
        alert("Please wait until processing finishes.");
        return;
      }

      if (
        selectedFiles.length !== currentFiles.length ||
        (currentFiles.length > 0 && snapshotbtn.disabled)
      ) {
        alert("Please process all files successfully first.");
        return;
      }

      if (selectedFiles.length === 0) {
        const confirmed = confirm(
          "No files selected. Verify against an empty selection?",
        );

        if (!confirmed) return;
      }

      clearVerification();

      try {
        const results = verifyFiles(snapshot.files, selectedFiles);
        displayVerificationResults(results, snapshot.name);
      } catch (error) {
        console.log(error);
        alert("Verification failed: " + error.message);
      }
    });

    const view = document.createElement("ul");
    view.classList.add("hide");

    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "Delete Snapshot";
    deleteBtn.classList.add("delete-btn");
    actions.appendChild(deleteBtn);

    deleteBtn.addEventListener("click", async function () {
      const confirmed = confirm(`Delete snapshot "${snapshot.name}"?`);

      if (!confirmed) {
        return;
      }
      deleteBtn.disabled = true;

      try {
        await deleteSnapshotFromDB(db, snapshot.id);
      } catch (error) {
        console.error(error);
        alert("Failed to delete snapshot.");

        deleteBtn.disabled = false;
        return;
      }

      const index = snapshots.findIndex((item) => item.id === snapshot.id);
      if (index !== -1) {
        snapshots.splice(index, 1);
      }
      clearVerification();
      displaySnapshots();
    });

    for (let i = 0; i < snapshot.files.length; i++) {
      const file = snapshot.files[i];

      const li = document.createElement("li");

      li.textContent = `${file.name} - ${(file.size / 1024).toFixed(2)} KB`;

      const hashElement = document.createElement("p");

      hashElement.textContent = "SHA-256: " + file.hash;
      hashElement.classList.add("hash");

      li.appendChild(hashElement);

      view.appendChild(li);
    }

    viewBtn.addEventListener("click", () => {
      const isHidden = view.classList.toggle("hide");

      if (isHidden) {
        viewBtn.textContent = "View Files";
      } else {
        viewBtn.textContent = "Hide Files";
      }
    });

    card.appendChild(view);
    snapshotList.appendChild(card);
  }
}

function displayVerificationResults(results, name) {
  verificationResults.innerHTML = "";
  verificationResults.classList.remove("hide");

  const title = document.createElement("h2");
  title.textContent = "Verification Results";

  const subtitle = document.createElement("p");
  const verifiedAt = new Date().toISOString();
  subtitle.textContent = "Snapshot: " + name;

  verificationResults.appendChild(title);
  verificationResults.appendChild(subtitle);

  const categories = [
    {
      label: "Unchanged",
      status: "unchanged",
      files: results.unchanged,
    },
    {
      label: "Modified",
      status: "modified",
      files: results.modified,
    },
    {
      label: "Missing",
      status: "missing",
      files: results.missing,
    },
    {
      label: "Newly Added",
      status: "added",
      files: results.newlyAdded,
    },
  ];

  const summary = document.createElement("div");

  summary.classList.add("verification-summary");

  for (const category of categories) {
    const card = document.createElement("button");

    card.type = "button";

    card.setAttribute("aria-pressed", "false");

    card.classList.add("result-card", category.status);

    card.dataset.status = category.status;

    const count = document.createElement("span");
    count.classList.add("result-number");
    count.textContent = category.files.length;

    const label = document.createElement("span");
    label.classList.add("result-label");
    label.textContent = category.label;
    card.appendChild(count);
    card.appendChild(label);

    summary.appendChild(card);
  }

  verificationResults.appendChild(summary);

  if (
    results.modified.length === 0 &&
    results.missing.length === 0 &&
    results.newlyAdded.length === 0 &&
    results.unchanged.length > 0
  ) {
    const message = document.createElement("p");

    message.textContent = "Verification successful! All files are unchanged.";

    message.classList.add("verification-success");

    verificationResults.appendChild(message);
  }

  const controls = document.createElement("div");
  controls.classList.add("verification-controls");

  const searchInput = document.createElement("input");

  searchInput.type = "search";
  searchInput.placeholder = "Search filenames...";
  searchInput.setAttribute("aria-label", "Search filenames");
  searchInput.classList.add("search-input");

  controls.appendChild(searchInput);

  const statusFilter = document.createElement("select");

  statusFilter.classList.add("status-filter");
  statusFilter.setAttribute("aria-label", "Filter by status");

  const allOption = document.createElement("option");

  allOption.value = "all";
  allOption.textContent = "All Files";

  statusFilter.appendChild(allOption);

  for (const category of categories) {
    const option = document.createElement("option");

    option.value = category.status;
    option.textContent = category.label;

    statusFilter.appendChild(option);
  }

  controls.appendChild(statusFilter);

  verificationResults.appendChild(controls);

  const resultCount = document.createElement("p");

  resultCount.classList.add("result-count");

  verificationResults.appendChild(resultCount);

  const details = document.createElement("div");

  details.classList.add("verification-details");
  verificationResults.appendChild(details);

  const reportBtn = document.createElement("button");

  reportBtn.textContent = "Download Verification Report";

  reportBtn.classList.add("report-btn");

  verificationResults.appendChild(reportBtn);

  reportBtn.addEventListener("click", () => {
    const report = generateVerificationReport(categories, name, verifiedAt);

    const filename = name.replace(/[^a-zA-Z0-9_-]/g, "_");

    downloadFile(report, filename + "_Report.txt", "text/plain;charset=utf-8");
  });

  const resultCards = summary.querySelectorAll(".result-card");

  function updateResults() {
    renderFilteredResults(
      categories,
      searchInput.value,
      statusFilter.value,
      details,
      resultCount,
    );

    resultCards.forEach((card) => {
      const active = card.dataset.status === statusFilter.value;

      card.classList.toggle("active-filter", active);

      card.setAttribute("aria-pressed", String(active));
    });
  }

  searchInput.addEventListener("input", updateResults);

  statusFilter.addEventListener("change", updateResults);

  resultCards.forEach((card) => {
    card.addEventListener("click", () => {
      const status = card.dataset.status;

      if (statusFilter.value === status) {
        statusFilter.value = "all";
      } else {
        statusFilter.value = status;
      }

      updateResults();
    });
  });

  updateResults();

  verificationResults.scrollIntoView({
    behavior: "smooth",
  });
}

function renderFilteredResults(
  categories,
  searchText,
  selectedStatus,
  details,
  resultCount,
) {
  details.innerHTML = "";

  const query = searchText.trim().toLowerCase();

  let matchingCount = 0;

  const totalCount = categories.reduce(
    (total, category) => total + category.files.length,
    0,
  );

  for (const category of categories) {
    if (selectedStatus !== "all" && category.status !== selectedStatus) {
      continue;
    }

    const filteredFiles = category.files.filter((file) =>
      file.name.toLowerCase().includes(query),
    );

    if (filteredFiles.length === 0) {
      continue;
    }

    matchingCount += filteredFiles.length;

    const heading = document.createElement("h3");

    heading.textContent = `${category.label} (${filteredFiles.length})`;

    details.appendChild(heading);

    const list = document.createElement("ul");

    for (const file of filteredFiles) {
      const li = document.createElement("li");

      li.textContent = file.name;

      li.classList.add("result-file", category.status);

      if (category.status === "modified") {
        const oldHash = document.createElement("p");

        oldHash.textContent = "Old Hash: " + file.oldFile.hash;

        oldHash.classList.add("hash");

        const newHash = document.createElement("p");

        newHash.textContent = "New Hash: " + file.newFile.hash;

        newHash.classList.add("hash");

        li.appendChild(oldHash);
        li.appendChild(newHash);

        appendTextDiffControl(li, file);
      }

      list.appendChild(li);
    }

    details.appendChild(list);
  }

  resultCount.textContent = `Showing ${matchingCount} of ${totalCount} files`;

  if (matchingCount === 0) {
    const message = document.createElement("p");

    message.textContent = "No matching files found.";

    message.classList.add("empty-message");

    details.appendChild(message);
  }
}

function renderLineDiff(diff, container) {
  container.innerHTML = "";

  const added = diff.filter((line) => line.type === "added").length;

  const removed = diff.filter((line) => line.type === "removed").length;

  const summary = document.createElement("p");

  summary.textContent = `Added: ${added} | Removed: ${removed}`;

  container.appendChild(summary);

  if (added === 0 && removed === 0) {
    const message = document.createElement("p");

    message.textContent =
      "No line-level differences found. " +
      "File bytes may differ due to line endings.";

    container.appendChild(message);
  }

  for (const line of diff) {
    const row = document.createElement("div");
    row.classList.add("diff-row", `diff-${line.type}`);

    const oldNumber = document.createElement("span");
    oldNumber.textContent = line.oldLine ?? "";

    const newNumber = document.createElement("span");
    newNumber.textContent = line.newLine ?? "";

    const symbol = document.createElement("span");

    symbol.textContent =
      line.type === "removed" ? "-" : line.type === "added" ? "+" : " ";

    const content = document.createElement("span");
    content.classList.add("diff-content");
    content.textContent = line.text;

    row.appendChild(oldNumber);
    row.appendChild(newNumber);
    row.appendChild(symbol);
    row.appendChild(content);

    container.appendChild(row);
  }
}

function appendTextDiffControl(li, file) {
  const oldText = file.oldFile.textContent;
  const newText = file.newFile.textContent;

  if (typeof oldText !== "string" || typeof newText !== "string") {
    const message = document.createElement("p");

    message.textContent = "Text comparison unavailable for this file.";

    li.appendChild(message);
    return;
  }

  const diffBtn = document.createElement("button");
  diffBtn.textContent = "View Text Diff";
  diffBtn.classList.add("diff-btn");

  const panel = document.createElement("div");
  panel.classList.add("diff-panel", "hide");

  let rendered = false;

  diffBtn.addEventListener("click", () => {
    if (!rendered) {
      try {
        const diff = computeLineDiff(oldText, newText);

        renderLineDiff(diff, panel);

        rendered = true;
      } catch (error) {
        alert(error.message);
        return;
      }
    }

    const isHidden = panel.classList.toggle("hide");

    diffBtn.textContent = isHidden ? "View Text Diff" : "Hide Text Diff";
  });

  li.appendChild(diffBtn);
  li.appendChild(panel);
}

function clearVerification() {
  verificationResults.innerHTML = "";
  verificationResults.classList.add("hide");
}

async function initializeDatabase() {
  fileInput.disabled = true;
  snapshotbtn.disabled = true;

  try {
    db = await openDatabase();

    console.log("Database opened successfully");

    const storedSnapshots = await getAllSnapshots(db);

    snapshots.length = 0;

    storedSnapshots.sort((a, b) => b.createDate.localeCompare(a.createDate));

    for (const snapshot of storedSnapshots) snapshots.push(snapshot);

    displaySnapshots();
    fileInput.disabled = false;
    importInput.disabled = false;
  } catch (error) {
    console.error("Database initialization failed: ", error);
    alert("Unable to load database. Please refresh the page.");
  }
}

fileInput.addEventListener("change", async function () {
  await processFiles(fileInput.files);
});

dropZone.addEventListener("dragenter", (event) => {
  event.preventDefault();

  if (!fileInput.disabled) {
    dropZone.classList.add("drag-active");
  }
});

dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();

  if (fileInput.disabled) {
    event.dataTransfer.dropEffect = "none";
    return;
  }

  event.dataTransfer.dropEffect = "copy";

  dropZone.classList.add("drag-active");
});

dropZone.addEventListener("dragleave", (event) => {
  if (event.relatedTarget && dropZone.contains(event.relatedTarget)) {
    return;
  }

  dropZone.classList.remove("drag-active");
});

dropZone.addEventListener("drop", async (event) => {
  event.preventDefault();

  dropZone.classList.remove("drag-active");

  if (fileInput.disabled) {
    alert("Please wait until processing finishes.");
    return;
  }

  const files = Array.from(event.dataTransfer.files);

  if (files.length === 0) {
    return;
  }

  fileInput.files = event.dataTransfer.files;

  await processFiles(files);
});

document.addEventListener("dragover", (event) => {
  if (Array.from(event.dataTransfer.types).includes("Files")) {
    event.preventDefault();
  }
});

document.addEventListener("drop", (event) => {
  if (Array.from(event.dataTransfer.types).includes("Files")) {
    event.preventDefault();
  }
});

const snapshotbtn = document.getElementById("snapshotBtn");

snapshotbtn.addEventListener("click", async function () {
  if (
    selectedFiles.length === 0 ||
    selectedFiles.length !== currentFiles.length ||
    snapshotbtn.disabled ||
    !db
  ) {
    alert("Please process all files first.");
    return;
  }

  const name = snapshotName.value.trim();

  if (name === "") {
    alert("Please enter a snapshot name.");
    snapshotName.focus();
    return;
  }

  let totalSize = 0;

  for (let i = 0; i < selectedFiles.length; i++)
    totalSize += selectedFiles[i].size;

  if (storeText.checked) {
    const textBytes = selectedFiles.reduce(
      (total, file) =>
        total + (typeof file.textContent === "string" ? file.size : 0),
      0,
    );

    if (textBytes > MAX_SNAPSHOT_TEXT_BYTES) {
      alert(
        "Too much text to store. Select fewer files " +
          "or uncheck text storage.",
      );
      return;
    }
  }

  const snapshot = {
    id: crypto.randomUUID(),
    name: name,
    createDate: new Date().toISOString(),
    totalSize: totalSize,
    fileCount: selectedFiles.length,
    files: selectedFiles.map((file) => {
      const { textContent, ...metadata } = file;

      if (storeText.checked && typeof textContent === "string") {
        return { ...metadata, textContent };
      }

      return metadata;
    }),
  };

  snapshotbtn.disabled = true;
  clearbtn.disabled = true;
  fileInput.disabled = true;
  snapshotName.disabled = true;

  try {
    await saveSnapshot(db, snapshot);
  } catch (error) {
    console.log(error);
    alert("Failed to save snapshot.");
    return;
  } finally {
    snapshotbtn.disabled = false;
    clearbtn.disabled = false;
    fileInput.disabled = false;
    snapshotName.disabled = false;
  }

  snapshots.unshift(snapshot);

  displaySnapshots();

  console.log("Files processed:", selectedFiles.length);
  console.log("Snapshots saved:", snapshots.length);
  alert("Snapshot created succesfully!");

  snapshotName.value = "";
  storeText.checked = false;
});

clearbtn.addEventListener("click", () => {
  clearVerification();
  fileList.innerHTML = "";
  fileInput.value = "";
  aboutfiles.innerHTML = "";
  snapshotName.value = "";

  selectedFiles = [];
  currentFiles = [];

  snapshotbtn.disabled = true;
  storeText.checked = false;

  clear.forEach((element) => {
    element.classList.add("hide");
  });
});

importInput.addEventListener("change", async function () {
  const file = importInput.files[0];

  if (!file) return;

  if (!db) {
    alert("Data base is not ready.");
    importInput.value = "";
    return;
  }
  importInput.disabled = true;
  try {
    if (file.size > 5 * 1024 * 1024) {
      throw new Error("JSON file is too large.");
    }

    const text = await file.text();
    const data = JSON.parse(text);

    const snapshot = await validateImportSnapshot(data);

    await saveSnapshot(db, snapshot);

    snapshots.push(snapshot);

    snapshots.sort((a, b) => b.createDate.localeCompare(a.createDate));

    displaySnapshots();

    alert("Snapshot imported successfully!.");
  } catch (error) {
    console.error(error);
    alert("Import failed: " + error.message);
  } finally {
    importInput.disabled = false;
    importInput.value = "";
  }
});

initializeDatabase();
