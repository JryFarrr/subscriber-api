"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = require("node:test");
const node_assert_1 = __importDefault(require("node:assert"));
(0, node_test_1.describe)('Subscriber API Logic & Q4 Bug Fix Test', () => {
    (0, node_test_1.test)('Q4 bug fix test: correct reduce implementation', () => {
        // Original buggy function:
        // function getTotalUsageMB(records) {
        //   return records.reduce((total, record) => {
        //     total += record.dataUsageMB;
        //   }); // Missing initial value and return statement!
        // }
        // Fixed function:
        function getTotalUsageMBFixed(records) {
            return records.reduce((total, record) => total + record.dataUsageMB, 0);
        }
        const records = [
            { dataUsageMB: 1500 },
            { dataUsageMB: 1200 },
            { dataUsageMB: 6000 }
        ];
        const total = getTotalUsageMBFixed(records);
        node_assert_1.default.strictEqual(total, 8700);
    });
});
