import { test, describe } from 'node:test';
import assert from 'node:assert';

describe('Subscriber API Logic & Q4 Bug Fix Test', () => {
  test('Q4 bug fix test: correct reduce implementation', () => {
    // Original buggy function:
    // function getTotalUsageMB(records) {
    //   return records.reduce((total, record) => {
    //     total += record.dataUsageMB;
    //   }); // Missing initial value and return statement!
    // }

    // Fixed function:
    function getTotalUsageMBFixed(records: Array<{ dataUsageMB: number }>): number {
      return records.reduce((total, record) => total + record.dataUsageMB, 0);
    }

    const records = [
      { dataUsageMB: 1500 },
      { dataUsageMB: 1200 },
      { dataUsageMB: 6000 }
    ];

    const total = getTotalUsageMBFixed(records);
    assert.strictEqual(total, 8700);
  });
});
