export function findDuplicateName(files) {
  const names = new Set();

  for (const file of files) {
    if (names.has(file.name)) {
      return file.name;
    }
    names.add(file.name);
  }
  return null;
}

function createFileMap(files) {
  const fileMap = new Map();

  for (const file of files) {
    if (fileMap.has(file.name)) {
      throw new Error(`Duplicate filename: ${file.name}`);
    }
    fileMap.set(file.name, file);
  }

  return fileMap;
}

export function verifyFiles(oldFiles, newFiles) {
  const oldMap = createFileMap(oldFiles);
  const newMap = createFileMap(newFiles);

  const results = {
    unchanged: [],
    modified: [],
    missing: [],
    newlyAdded: [],
  };
  for (const oldFile of oldFiles) {
    if (!newMap.has(oldFile.name)) {
      results.missing.push(oldFile);
    } else {
      const newFile = newMap.get(oldFile.name);

      if (oldFile.hash === newFile.hash) {
        results.unchanged.push(newFile);
      } else {
        results.modified.push({
          name: oldFile.name,
          oldFile: oldFile,
          newFile: newFile,
        });
      }
    }
  }

  for (const newFile of newFiles) {
    if (!oldMap.has(newFile.name)) {
      results.newlyAdded.push(newFile);
    }
  }
  return results;
}
