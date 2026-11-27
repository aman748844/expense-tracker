const escapeCsvField = (value, isNumeric = false) => {
  if (value === null || value === undefined) return '';
  let str = String(value);

  // Guard against CSV spreadsheet formula injection on text fields
  if (!isNumeric && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const formatDateYYYYMMDD = (date) => {
  const d = new Date(date);
  return d.toISOString().slice(0, 10);
};

/**
 * Format transactions into CSV matching specification:
 * Date,Type,Category,Account,Amount,Note
 */
const transactionsToCsv = (transactions) => {
  const header = 'Date,Type,Category,Account,Amount,Note';
  const rows = transactions.map((tx) => {
    const formattedDate = formatDateYYYYMMDD(tx.date);
    const formattedType = tx.type === 'income' ? 'Income' : 'Expense';
    const category = tx.categoryName || '';
    const account = tx.accountName || '';
    const amount = Number(tx.amount);
    const note = tx.note || '';

    return [
      escapeCsvField(formattedDate, false),
      escapeCsvField(formattedType, false),
      escapeCsvField(category, false),
      escapeCsvField(account, false),
      escapeCsvField(amount, true),
      escapeCsvField(note, false),
    ].join(',');
  });

  return [header, ...rows].join('\n');
};

module.exports = {
  transactionsToCsv,
  escapeCsvField,
};

