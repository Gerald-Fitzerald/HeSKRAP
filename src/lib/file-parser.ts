import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type { ParsedFileData } from '@/types/metadata';

export async function parseFile(file: File): Promise<ParsedFileData> {
  const extension = file.name.split('.').pop()?.toLowerCase();
  
  if (extension === 'csv') {
    return parseCsv(file);
  } else if (extension === 'xlsx' || extension === 'xls') {
    return parseXlsx(file);
  }
  
  throw new Error('Unsupported file format. Please upload a CSV or XLSX file.');
}

async function parseCsv(file: File): Promise<ParsedFileData> {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      complete: (results) => {
        const data = results.data as string[][];
        if (data.length < 2) {
          reject(new Error('CSV file must have at least a header row and one data row.'));
          return;
        }
        
        const headers = data[0] || [];
        const rows = data.slice(1).filter(row => row.some(cell => cell && cell.trim()));
        
        resolve({
          headers,
          rows,
          fileName: file.name,
        });
      },
      error: (error) => {
        reject(new Error(`Failed to parse CSV: ${error.message}`));
      },
    });
  });
}

async function parseXlsx(file: File): Promise<ParsedFileData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        const jsonData = XLSX.utils.sheet_to_json<string[]>(worksheet, { header: 1 });
        
        if (jsonData.length < 2) {
          reject(new Error('Excel file must have at least a header row and one data row.'));
          return;
        }
        
        const headers = (jsonData[0] || []).map(h => String(h || ''));
        const rows = jsonData.slice(1)
          .map(row => (row as string[]).map(cell => String(cell || '')))
          .filter(row => row.some(cell => cell.trim()));
        
        resolve({
          headers,
          rows,
          fileName: file.name,
        });
      } catch (error) {
        reject(new Error(`Failed to parse Excel file: ${error}`));
      }
    };
    
    reader.onerror = () => {
      reject(new Error('Failed to read file.'));
    };
    
    reader.readAsBinaryString(file);
  });
}

export function exportToCsv(data: Record<string, unknown>[], filename: string): void {
  const csv = Papa.unparse(data);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, filename);
}

export function exportToXlsx(data: Record<string, unknown>[], filename: string): void {
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Results');
  XLSX.writeFile(workbook, filename);
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}