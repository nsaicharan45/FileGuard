import { generateHash } from "./hashing.js";

import { findDuplicateName } from "./verification.js";

import { isSupportedTextFile, splitLines } from "./text-diff.js";

import {
  MAX_DIFF_BYTES,
  MAX_DIFF_LINES,
  MAX_SNAPSHOT_TEXT_BYTES,
} from "./config.js";

export function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type: type });

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);

  link.click();

  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export function exportSnapshot(snapshot) {
  if (
    snapshot.files.some((file) => typeof file.textContent === "string") &&
    !confirm(
      "This snapshot contains original file text. " +
        "Do you want to export it?",
    )
  ) {
    return;
  }

  const exportData = {
    format: "FileGuard",
    version: 1,
    exportedAt: new Date().toISOString(),
    snapshot: snapshot,
  };

  const json = JSON.stringify(exportData, null, 2);

  if (new Blob([json]).size > 5 * 1024 * 1024) {
    alert("This snapshot exceeds the JSON import limit.");
    return;
  }

  const filename = snapshot.name.replace(/[^a-zA-Z0-9_-]/g, "_");

  downloadFile(json, filename + ".json", "application/json");
}

export async function validateImportSnapshot(data) {
  if (
    !data ||
    typeof data !== "object" ||
    data.format !== "FileGuard" ||
    data.version !== 1
  ) {
    throw new Error("Invalid or unsupported FileGuard format.");
  }

  const snapshot = data.snapshot;

  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    throw new Error("Invalid snapshot object.");
  }

  if (
    typeof snapshot.name !== "string" ||
    snapshot.name.trim() === "" ||
    snapshot.name.length > 100
  ) {
    throw new Error("Invalid snapshot name.");
  }

  if (
    typeof snapshot.createDate !== "string" ||
    !Number.isFinite(Date.parse(snapshot.createDate))
  ) {
    throw new Error("Invalid creation Date.");
  }

  const createDate = new Date(snapshot.createDate).toISOString();

  if (createDate !== snapshot.createDate) {
    throw new Error("Invalid ISO timestamp.");
  }

  if (!Array.isArray(snapshot.files) || snapshot.files.length === 0) {
    throw new Error("Invalid files array.");
  }

  const validatedFiles = [];
  const hashPattern = /^[a-fA-F0-9]{64}$/;

  let totalSize = 0;
  let totalTextBytes = 0;
  for (const file of snapshot.files) {
    if (!file || typeof file !== "object" || Array.isArray(file)) {
      throw new Error("Invalid file object.");
    }
    if (typeof file.name !== "string" || file.name.trim() === "") {
      throw new Error("Invalid filename.");
    }

    if (!Number.isSafeInteger(file.size) || file.size < 0) {
      throw new Error(`Invalid size: ${file.name}`);
    }

    if (typeof file.hash !== "string" || !hashPattern.test(file.hash)) {
      throw new Error(`Invalid hash: ${file.name}`);
    }

    if (
      file.lastModified !== undefined &&
      !Number.isSafeInteger(file.lastModified)
    ) {
      throw new Error(`Invalid modification date: ${file.name}`);
    }

    const fileInfo = {
      name: file.name,
      size: file.size,
      hash: file.hash.toLowerCase(),
      lastModified: file.lastModified,
    };

    if (file.textContent !== undefined) {
      if (
        typeof file.textContent !== "string" ||
        !isSupportedTextFile(file.name)
      ) {
        throw new Error("Invalid text contents.");
      }

      const bytes = new TextEncoder().encode(file.textContent);

      if (
        bytes.length > MAX_DIFF_BYTES ||
        bytes.length !== file.size ||
        splitLines(file.textContent).length > MAX_DIFF_LINES
      ) {
        throw new Error("Invalid text size or line count.");
      }

      const decoded = new TextDecoder("utf-8", {
        fatal: true,
        ignoreBOM: true,
      }).decode(bytes);

      if (decoded !== file.textContent) {
        throw new Error("Invalid text encoding.");
      }

      const actualHash = await generateHash(bytes);

      if (actualHash !== fileInfo.hash) {
        throw new Error(`Text does not match the saved hash: ${file.name}`);
      }

      totalTextBytes += bytes.length;

      if (totalTextBytes > MAX_SNAPSHOT_TEXT_BYTES) {
        throw new Error("Snapshot contains too much text.");
      }

      fileInfo.textContent = file.textContent;
    }

    validatedFiles.push(fileInfo);

    totalSize += file.size;

    if (!Number.isSafeInteger(totalSize)) {
      throw new Error("Total file size is too large.");
    }
  }

  const duplicate = findDuplicateName(validatedFiles);
  if (duplicate !== null) {
    throw new Error(`Duplicate filename: ${duplicate}`);
  }

  return {
    id: crypto.randomUUID(),
    name: snapshot.name.trim(),
    createDate: createDate,
    totalSize: totalSize,
    fileCount: validatedFiles.length,
    files: validatedFiles,
  };
}

export function generateVerificationReport(categories, name, verifiedAt) {
  let report = "FILEGUARD VERIFICATION REPORT\n";

  report += "================================\n\n";

  report += `Snapshot: ${name}\n`;
  report += `Verified At: ${verifiedAt}\n\n`;

  report += "SUMMARY\n";
  report += "--------------------------------\n";

  for (const category of categories) {
    report += `${category.label}: ${category.files.length}\n`;
  }

  const total = categories.reduce(
    (sum, category) => sum + category.files.length,
    0,
  );

  report += `Total Results: ${total}\n`;

  report += "\nDETAILED RESULTS\n";

  for (const category of categories) {
    report += "\n================================\n";

    report += `${category.label} (${category.files.length})\n`;

    report += "================================\n";

    if (category.files.length === 0) {
      report += "No files\n";
      continue;
    }

    for (const file of category.files) {
      report += `Filename: ${file.name}\n`;

      if (category.status === "modified") {
        report += `Old Size: ${file.oldFile.size} bytes\n`;
        report += `New Size: ${file.newFile.size} bytes\n`;

        report += `Old Hash: ${file.oldFile.hash}\n`;
        report += `New Hash: ${file.newFile.hash}\n`;
      } else {
        report += `Size: ${file.size} bytes\n`;
        report += `SHA-256: ${file.hash}\n`;
      }

      report += "\n";
    }
  }

  return report;
}
