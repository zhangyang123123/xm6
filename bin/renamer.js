#!/usr/bin/env node

import { Command, InvalidArgumentError } from 'commander';
import chalk from 'chalk';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';
import { renameFiles } from '../src/renamer.js';

if (process.platform === 'win32') {
  try {
    execSync('chcp 65001 >nul 2>&1', { stdio: 'ignore' });
  } catch (e) {}
  try {
    if (process.stdout._handle) {
      process.stdout._handle.setMode && process.stdout._handle.setMode(1);
    }
  } catch (e) {}
}

function parseNumber(value) {
  const parsed = parseInt(value, 10);
  if (isNaN(parsed)) {
    throw new InvalidArgumentError('必须是一个数字');
  }
  return parsed;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const packageJsonPath = path.join(__dirname, '..', 'package.json');
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));

const program = new Command();

program
  .name('renamer')
  .description('批量重命名文件的命令行工具')
  .version(packageJson.version);

program
  .command('ren <dir>')
  .description('重命名指定目录下的文件')
  .option('--prefix <prefix>', '为文件名添加前缀')
  .option('--suffix <suffix>', '为文件名添加后缀')
  .option('--replace <text>', '需要替换的文字')
  .option('--with <text>', '替换为该文字（与 --replace 配合使用）')
  .option('--pattern <pattern>', '序号重命名模式，使用 {n} 作为占位符，如 img_{n}')
  .option('--start <number>', '序号起始值', parseNumber, 1)
  .option('--pad <number>', '序号补零位数', parseNumber, 0)
  .option('--ext <extensions>', '按扩展名过滤，多个扩展名用逗号分隔，如 jpg,png')
  .option('-r, --recursive', '递归处理子目录', false)
  .option('-d, --dry-run', '仅预览将要执行的操作，不真正重命名', false)
  .action((dir, options) => {
    const targetDir = path.resolve(dir);

    if (!fs.existsSync(targetDir)) {
      console.error(chalk.red(`错误：目录不存在 - ${targetDir}`));
      process.exit(1);
    }

    if (!fs.statSync(targetDir).isDirectory()) {
      console.error(chalk.red(`错误：路径不是一个目录 - ${targetDir}`));
      process.exit(1);
    }

    const hasMode = options.prefix || options.suffix || (options.replace && options.with !== undefined) || options.pattern;
    if (!hasMode) {
      console.error(chalk.yellow('请至少指定一种重命名模式：--prefix, --suffix, --replace/--with, 或 --pattern'));
      program.outputHelp();
      process.exit(1);
    }

    if (options.replace && options.with === undefined) {
      console.error(chalk.yellow('使用 --replace 时必须同时指定 --with 参数'));
      process.exit(1);
    }

    if (options.dryRun) {
      console.log(chalk.cyan('=== DRY RUN 模式（不会真正执行重命名）==='));
    }

    console.log(chalk.gray(`处理目录：${targetDir}`));
    if (options.recursive) console.log(chalk.gray('模式：递归处理子目录'));
    if (options.ext) console.log(chalk.gray(`扩展名过滤：${options.ext}`));
    console.log();

    const results = renameFiles(targetDir, options);

    let changedCount = 0;
    let successCount = 0;
    let errorCount = 0;
    let skippedCount = 0;

    for (const result of results) {
      const oldName = path.basename(result.oldPath);
      const newName = path.basename(result.newPath);
      const relDir = path.relative(targetDir, path.dirname(result.oldPath)) || '.';

      if (!result.changed) {
        console.log(chalk.gray(`[跳过] ${path.join(relDir, oldName)} - 无需修改`));
        skippedCount++;
        continue;
      }

      changedCount++;

      if (result.error) {
        console.log(chalk.red(`[失败] ${path.join(relDir, oldName)} → ${path.join(relDir, newName)}`));
        console.log(chalk.red(`       ${result.error}`));
        errorCount++;
      } else {
        const tag = options.dryRun ? chalk.blue('[预览]') : chalk.green('[成功]');
        console.log(`${tag} ${chalk.white(path.join(relDir, oldName))} ${chalk.gray('→')} ${chalk.cyan(path.join(relDir, newName))}`);
        successCount++;
      }
    }

    console.log();
    console.log(chalk.bold('=== 操作总结 ==='));
    console.log(chalk.white(`  总文件数：${results.length}`));
    console.log(chalk.cyan(`  需要重命名：${changedCount}`));
    if (options.dryRun) {
      console.log(chalk.blue(`  预览成功：${successCount}`));
    } else {
      console.log(chalk.green(`  重命名成功：${successCount}`));
    }
    console.log(chalk.red(`  失败：${errorCount}`));
    console.log(chalk.gray(`  跳过：${skippedCount}`));

    if (errorCount > 0) {
      process.exit(1);
    }
  });

program.parse(process.argv);
