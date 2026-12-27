import { MAX_DIFF_BYTES, MAX_DIFF_LINES } from "./config.js";

export function readTextForDiff(file, buffer) {
  if (!isSupportedTextFile(file.name) || file.size > MAX_DIFF_BYTES) {
    return undefined;
  }

  try {
    const decoder = new TextDecoder("utf-8", {
      fatal: true,
      ignoreBOM: true,
    });

    const text = decoder.decode(buffer);

    if (splitLines(text).length > MAX_DIFF_LINES) {
      return undefined;
    }

    return text;
  } catch (error) {
    return undefined;
  }
}
export function isSupportedTextFile(name) {
  const extensions = [
    "txt",
    "c",
    "cpp",
    "h",
    "hpp",
    "js",
    "ts",
    "html",
    "css",
    "json",
    "md",
    "py",
    "java",
    "csv",
    "xml",
    "sql",
    "log",
  ];

  const extension = name.split(".").pop().toLowerCase();

  return extensions.includes(extension);
}

export function splitLines(text) {
  return text === "" ? [] : text.split(/\r\n|\n|\r/);
}

export function computeLineDiff(oldText, newText) {
  const oldLines = splitLines(oldText);
  const newLines = splitLines(newText);

  const n = oldLines.length;
  const m = newLines.length;

  if (n > MAX_DIFF_LINES || m > MAX_DIFF_LINES) {
    throw new Error("Text is too large to compare.");
  }

  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));

  // Fill the DP table
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const diff = [];

  let i = 0;
  let j = 0;

  while (i < n || j < m) {
    if (i < n && j < m && oldLines[i] === newLines[j]) {
      diff.push({
        type: "same",
        text: oldLines[i],
        oldLine: i + 1,
        newLine: j + 1,
      });

      i++;
      j++;
    } else if (i < n && (j === m || dp[i + 1][j] >= dp[i][j + 1])) {
      diff.push({
        type: "removed",
        text: oldLines[i],
        oldLine: i + 1,
        newLine: null,
      });

      i++;
    } else {
      diff.push({
        type: "added",
        text: newLines[j],
        oldLine: null,
        newLine: j + 1,
      });

      j++;
    }
  }

  return diff;
}
