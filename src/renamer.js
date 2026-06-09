import fs from 'fs';
import path from 'path';

function collectFiles(dir, recursive, extensions) {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (recursive) {
        results.push(...collectFiles(fullPath, recursive, extensions));
      }
    } else if (entry.isFile()) {
      if (extensions && extensions.length > 0) {
        const ext = path.extname(entry.name).slice(1).toLowerCase();
        if (extensions.map(e => e.toLowerCase()).includes(ext)) {
          results.push(fullPath);
        }
      } else {
        results.push(fullPath);
      }
    }
  }

  return results;
}

function padNumber(num, pad) {
  if (!pad || pad <= 1) return String(num);
  return String(num).padStart(pad, '0');
}

function generateNewName(filePath, options, index) {
  const dir = path.dirname(filePath);
  const ext = path.extname(filePath);
  const baseName = path.basename(filePath, ext);

  let newBaseName = baseName;

  if (options.replace && options.with !== undefined) {
    newBaseName = newBaseName.split(options.replace).join(options.with);
  }

  if (options.prefix) {
    newBaseName = options.prefix + newBaseName;
  }

  if (options.suffix) {
    newBaseName = newBaseName + options.suffix;
  }

  if (options.pattern) {
    const n = (options.start || 1) + index;
    newBaseName = options.pattern.replace(/\{n\}/g, padNumber(n, options.pad || 0));
  }

  return path.join(dir, newBaseName + ext);
}

export function renameFiles(dir, options) {
  const extensions = options.ext
    ? options.ext.split(',').map(e => e.trim()).filter(Boolean)
    : null;

  const files = collectFiles(dir, options.recursive || false, extensions);

  const results = [];

  files.forEach((filePath, index) => {
    const newPath = generateNewName(filePath, options, index);
    const changed = newPath !== filePath;

    let success = false;
    let error = null;

    if (changed && !options.dryRun) {
      try {
        if (fs.existsSync(newPath)) {
          throw new Error('目标文件已存在');
        }
        fs.renameSync(filePath, newPath);
        success = true;
      } catch (err) {
        error = err.message;
      }
    } else if (changed) {
      success = true;
    }

    results.push({
      oldPath: filePath,
      newPath: newPath,
      changed,
      success,
      error,
    });
  });

  return results;
}

export default { renameFiles };
