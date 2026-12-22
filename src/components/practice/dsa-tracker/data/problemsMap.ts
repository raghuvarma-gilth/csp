import type { PracticeProblemDef } from './types';

export const problemsMap: Record<string, PracticeProblemDef> = {
  'two-sum': {
    id: 'two-sum',
    title: 'Two Sum',
    difficulty: 'Easy',
    difficultyColor: '#34d399',
    tags: ['Array', 'HashMap'],
    description: `Given an array of integers <code>nums</code> and an integer <code>target</code>, return <em>indices of the two numbers</em> such that they add up to <code>target</code>.<br><br>You may assume that each input would have <strong>exactly one solution</strong>, and you may not use the same element twice.<br><br>You can return the answer in any order.`,
    examples: [
      { input: 'nums = [2,7,11,15], target = 9', output: '[0,1]', explanation: 'nums[0] + nums[1] = 2 + 7 = 9' },
      { input: 'nums = [3,2,4], target = 6', output: '[1,2]', explanation: 'nums[1] + nums[2] = 2 + 4 = 6' },
      { input: 'nums = [3,3], target = 6', output: '[0,1]', explanation: 'nums[0] + nums[1] = 3 + 3 = 6' },
    ],
    constraints: [
      '2 <= nums.length <= 10^4',
      '-10^9 <= nums[i] <= 10^9',
      '-10^9 <= target <= 10^9',
      'Only one valid answer exists.',
    ],
    staticTestCases: [
      { input: '4\n2 7 11 15\n9', expected: '0 1', label: 'Example 1' },
      { input: '3\n3 2 4\n6', expected: '1 2', label: 'Example 2' },
      { input: '2\n3 3\n6', expected: '0 1', label: 'Example 3' },
    ],
    generateRandomInput: () => {
      const n = Math.floor(Math.random() * 50) + 4;
      const nums: number[] = [];
      const seen = new Set<number>();
      while (nums.length < n) {
        const val = Math.floor(Math.random() * 2000) - 1000;
        if (!seen.has(val)) {
          nums.push(val);
          seen.add(val);
        }
      }
      const i1 = Math.floor(Math.random() * n);
      let i2 = Math.floor(Math.random() * n);
      while (i1 === i2) i2 = Math.floor(Math.random() * n);
      return `${n}\n${nums.join(' ')}\n${nums[i1] + nums[i2]}`;
    },
    solve: (input: string) => {
      const lines = input.trim().split('\n');
      const nums = lines[1].split(' ').map(Number);
      const target = Number(lines[2]);
      const map = new Map<number, number>();
      for (let i = 0; i < nums.length; i++) {
        const prev = map.get(target - nums[i]);
        if (prev !== undefined) {
          const res = [prev, i].sort((a, b) => a - b);
          return `${res[0]} ${res[1]}`;
        }
        map.set(nums[i], i);
      }
      return '';
    },
    starters: {
      python: `from typing import List\n\ndef two_sum(nums: List[int], target: int) -> List[int]:\n    # Write your solution here\n    pass\n\nif __name__ == "__main__":\n    n = int(input())\n    nums = list(map(int, input().split()))\n    target = int(input())\n    result = two_sum(nums, target)\n    if result:\n        print(*sorted(result))\n`,
      cpp: `#include <bits/stdc++.h>\nusing namespace std;\n\nvector<int> twoSum(vector<int>& nums, int target) {\n    // Write your solution here\n    return {};\n}\n\nint main() {\n    int n; if(!(cin >> n)) return 0;\n    vector<int> nums(n);\n    for (int& x : nums) cin >> x;\n    int target; cin >> target;\n    auto res = twoSum(nums, target);\n    if (res.size() == 2) {\n        if (res[0] > res[1]) swap(res[0], res[1]);\n        cout << res[0] << ' ' << res[1] << '\\n';\n    }\n}\n`,
      c: `#include <stdio.h>\n#include <stdlib.h>\n\nvoid twoSum(int* nums, int n, int target, int* out) {\n    // Write your solution here\n}\n\nint main() {\n    int n; if(scanf("%d", &n) != 1) return 0;\n    int* nums = malloc(n * sizeof(int));\n    for (int i = 0; i < n; i++) scanf("%d", &nums[i]);\n    int target; scanf("%d", &target);\n    int out[2] = {-1, -1};\n    twoSum(nums, n, target, out);\n    if (out[0] != -1) {\n        if (out[0] > out[1]) { int t = out[0]; out[0] = out[1]; out[1] = t; }\n        printf("%d %d\\n", out[0], out[1]);\n    }\n    free(nums);\n}\n`,
      java: `import java.util.*;\n\npublic class Main {\n    public static int[] twoSum(int[] nums, int target) {\n        return new int[]{};\n    }\n\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        if (!sc.hasNextInt()) return;\n        int n = sc.nextInt();\n        int[] nums = new int[n];\n        for (int i = 0; i < n; i++) nums[i] = sc.nextInt();\n        int target = sc.nextInt();\n        int[] res = twoSum(nums, target);\n        if (res.length == 2) {\n            Arrays.sort(res);\n            System.out.println(res[0] + " " + res[1]);\n        }\n    }\n}\n`,
    },
  },

  'max-subarray': {
    id: 'max-subarray',
    title: 'Maximum Subarray (Kadane)',
    difficulty: 'Medium',
    difficultyColor: '#fbbf24',
    tags: ['Array', "Kadane's Algorithm", 'Dynamic Programming'],
    description: `Given an integer array <code>nums</code>, find the contiguous subarray with the <strong>largest sum</strong>, and return <em>its sum</em>.<br><br>A subarray is a contiguous non-empty sequence of elements within an array.`,
    examples: [
      { input: 'nums = [-2,1,-3,4,-1,2,1,-5,4]', output: '6', explanation: 'The subarray [4,-1,2,1] has the largest sum 6.' },
      { input: 'nums = [1]', output: '1' },
      { input: 'nums = [5,4,-1,7,8]', output: '23' },
    ],
    constraints: ['1 <= nums.length <= 10^5', '-10^4 <= nums[i] <= 10^4'],
    staticTestCases: [
      { input: '9\n-2 1 -3 4 -1 2 1 -5 4', expected: '6', label: 'Example 1' },
      { input: '1\n1', expected: '1', label: 'Single Element' },
      { input: '5\n5 4 -1 7 8', expected: '23', label: 'All Positive Core' },
      { input: '4\n-5 -2 -9 -1', expected: '-1', label: 'All Negative' },
    ],
    generateRandomInput: () => {
      const n = Math.floor(Math.random() * 40) + 5;
      const nums = Array.from({ length: n }, () => Math.floor(Math.random() * 41) - 20);
      return `${n}\n${nums.join(' ')}`;
    },
    solve: (input: string) => {
      const lines = input.trim().split('\n');
      const nums = lines[1].split(' ').map(Number);
      let cur = nums[0];
      let best = nums[0];
      for (let i = 1; i < nums.length; i++) {
        cur = Math.max(nums[i], cur + nums[i]);
        best = Math.max(best, cur);
      }
      return String(best);
    },
    starters: {
      python: `from typing import List\n\ndef max_subarray(nums: List[int]) -> int:\n    # Write Kadane's algorithm here\n    pass\n\nif __name__ == "__main__":\n    n = int(input())\n    nums = list(map(int, input().split()))\n    print(max_subarray(nums))\n`,
      cpp: `#include <bits/stdc++.h>\nusing namespace std;\n\nint maxSubArray(vector<int>& nums) {\n    // Write your solution here\n    return 0;\n}\n\nint main() {\n    int n; if(!(cin >> n)) return 0;\n    vector<int> nums(n);\n    for (int& x : nums) cin >> x;\n    cout << maxSubArray(nums) << '\\n';\n}\n`,
      c: `#include <stdio.h>\n#include <stdlib.h>\n\nint maxSubArray(int* nums, int n) {\n    return 0;\n}\n\nint main() {\n    int n; if(scanf("%d", &n) != 1) return 0;\n    int* nums = malloc(n * sizeof(int));\n    for (int i = 0; i < n; i++) scanf("%d", &nums[i]);\n    printf("%d\\n", maxSubArray(nums, n));\n    free(nums);\n}\n`,
      java: `import java.util.*;\n\npublic class Main {\n    public static int maxSubArray(int[] nums) {\n        return 0;\n    }\n\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        if (!sc.hasNextInt()) return;\n        int n = sc.nextInt();\n        int[] nums = new int[n];\n        for (int i = 0; i < n; i++) nums[i] = sc.nextInt();\n        System.out.println(maxSubArray(nums));\n    }\n}\n`,
    },
  },

  'binary-search': {
    id: 'binary-search',
    title: 'Binary Search',
    difficulty: 'Easy',
    difficultyColor: '#34d399',
    tags: ['Array', 'Binary Search'],
    description: `Given a sorted (in ascending order) integer array <code>nums</code> and an integer <code>target</code>, write a function to search <code>target</code> in <code>nums</code>.<br><br>If <code>target</code> exists, return its index; otherwise return <code>-1</code>. Aim for <code>O(log n)</code> runtime complexity.`,
    examples: [
      { input: 'nums = [-1,0,3,5,9,12], target = 9', output: '4' },
      { input: 'nums = [-1,0,3,5,9,12], target = 2', output: '-1' },
    ],
    constraints: ['1 <= nums.length <= 10^4', 'All integers in nums are unique and sorted in ascending order.'],
    staticTestCases: [
      { input: '6\n-1 0 3 5 9 12\n9', expected: '4', label: 'Found Target' },
      { input: '6\n-1 0 3 5 9 12\n2', expected: '-1', label: 'Missing Target' },
      { input: '1\n5\n5', expected: '0', label: 'Single Element Hit' },
    ],
    generateRandomInput: () => {
      const n = Math.floor(Math.random() * 40) + 5;
      const set = new Set<number>();
      while (set.size < n) set.add(Math.floor(Math.random() * 300) - 100);
      const nums = Array.from(set).sort((a, b) => a - b);
      const hit = Math.random() < 0.7;
      const target = hit ? nums[Math.floor(Math.random() * n)] : 999;
      return `${n}\n${nums.join(' ')}\n${target}`;
    },
    solve: (input: string) => {
      const lines = input.trim().split('\n');
      const nums = lines[1].split(' ').map(Number);
      const target = Number(lines[2]);
      let lo = 0;
      let hi = nums.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (nums[mid] === target) return String(mid);
        if (nums[mid] < target) lo = mid + 1;
        else hi = mid - 1;
      }
      return '-1';
    },
    starters: {
      python: `from typing import List\n\ndef binary_search(nums: List[int], target: int) -> int:\n    # Write O(log n) search here\n    return -1\n\nif __name__ == "__main__":\n    n = int(input())\n    nums = list(map(int, input().split()))\n    target = int(input())\n    print(binary_search(nums, target))\n`,
      cpp: `#include <bits/stdc++.h>\nusing namespace std;\n\nint binarySearch(vector<int>& nums, int target) {\n    return -1;\n}\n\nint main() {\n    int n; if(!(cin >> n)) return 0;\n    vector<int> nums(n);\n    for (int& x : nums) cin >> x;\n    int target; cin >> target;\n    cout << binarySearch(nums, target) << '\\n';\n}\n`,
      c: `#include <stdio.h>\n#include <stdlib.h>\n\nint binarySearch(int* nums, int n, int target) {\n    return -1;\n}\n\nint main() {\n    int n; if(scanf("%d", &n) != 1) return 0;\n    int* nums = malloc(n * sizeof(int));\n    for (int i = 0; i < n; i++) scanf("%d", &nums[i]);\n    int target; scanf("%d", &target);\n    printf("%d\\n", binarySearch(nums, n, target));\n    free(nums);\n}\n`,
      java: `import java.util.*;\n\npublic class Main {\n    public static int binarySearch(int[] nums, int target) {\n        return -1;\n    }\n\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        if (!sc.hasNextInt()) return;\n        int n = sc.nextInt();\n        int[] nums = new int[n];\n        for (int i = 0; i < n; i++) nums[i] = sc.nextInt();\n        int target = sc.nextInt();\n        System.out.println(binarySearch(nums, target));\n    }\n}\n`,
    },
  },

  'valid-palindrome': {
    id: 'valid-palindrome',
    title: 'Valid Palindrome',
    difficulty: 'Easy',
    difficultyColor: '#34d399',
    tags: ['Two Pointers', 'String'],
    description: `Given a string <code>s</code>, print <code>true</code> if it is a palindrome after converting all uppercase letters into lowercase and removing all non-alphanumeric characters, or <code>false</code> otherwise.`,
    examples: [
      { input: 's = "A man, a plan, a canal: Panama"', output: 'true' },
      { input: 's = "race a car"', output: 'false' },
    ],
    constraints: ['1 <= s.length <= 2 * 10^5'],
    staticTestCases: [
      { input: 'A man, a plan, a canal: Panama', expected: 'true', label: 'Classic Palindrome' },
      { input: 'race a car', expected: 'false', label: 'Non-Palindrome' },
      { input: ' ', expected: 'true', label: 'Empty After Clean' },
    ],
    generateRandomInput: () => {
      const chars = 'abc12xyz';
      let half = '';
      for (let i = 0; i < 6; i++) half += chars[Math.floor(Math.random() * chars.length)];
      if (Math.random() < 0.5) {
        return `${half}, ${half.split('').reverse().join('').toUpperCase()}!`;
      }
      return `${half}!!q`;
    },
    solve: (input: string) => {
      const cleaned = input.toLowerCase().replace(/[^a-z0-9]/g, '');
      const rev = cleaned.split('').reverse().join('');
      return cleaned === rev ? 'true' : 'false';
    },
    starters: {
      python: `import sys\n\ndef is_palindrome(s: str) -> bool:\n    # Write your solution here\n    return False\n\nif __name__ == "__main__":\n    s = sys.stdin.read().rstrip("\\n")\n    print("true" if is_palindrome(s) else "false")\n`,
      cpp: `#include <bits/stdc++.h>\nusing namespace std;\n\nbool isPalindrome(string s) {\n    return false;\n}\n\nint main() {\n    string s; getline(cin, s);\n    cout << (isPalindrome(s) ? "true" : "false") << '\\n';\n}\n`,
      c: `#include <stdio.h>\n#include <ctype.h>\n#include <string.h>\n\nint isPalindrome(const char* s) {\n    return 0;\n}\n\nint main() {\n    char s[4096];\n    if (!fgets(s, sizeof(s), stdin)) s[0] = '\\0';\n    printf("%s\\n", isPalindrome(s) ? "true" : "false");\n}\n`,
      java: `import java.util.*;\n\npublic class Main {\n    public static boolean isPalindrome(String s) {\n        return false;\n    }\n\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String s = sc.hasNextLine() ? sc.nextLine() : "";\n        System.out.println(isPalindrome(s) ? "true" : "false");\n    }\n}\n`,
    },
  },

  'valid-parentheses': {
    id: 'valid-parentheses',
    title: 'Valid Parentheses',
    difficulty: 'Easy',
    difficultyColor: '#34d399',
    tags: ['Stack', 'String'],
    description: `Given a string <code>s</code> containing just the characters <code>'('</code>, <code>')'</code>, <code>'{'</code>, <code>'}'</code>, <code>'['</code> and <code>']'</code>, determine if the input string is valid.<br><br>Open brackets must be closed by the same type of brackets in the correct order. Print <code>true</code> or <code>false</code>.`,
    examples: [
      { input: 's = "()[]{}"', output: 'true' },
      { input: 's = "(]"', output: 'false' },
      { input: 's = "([)]"', output: 'false' },
    ],
    constraints: ['1 <= s.length <= 10^4'],
    staticTestCases: [
      { input: '()[]{}', expected: 'true', label: 'Balanced Mixed' },
      { input: '(]', expected: 'false', label: 'Mismatched Pair' },
      { input: '{[()]}', expected: 'true', label: 'Nested Valid' },
      { input: '([)]', expected: 'false', label: 'Interleaved Invalid' },
    ],
    generateRandomInput: () => {
      const pairs = ['()', '[]', '{}'];
      let out = '';
      for (let i = 0; i < 6; i++) {
        const p = pairs[Math.floor(Math.random() * 3)];
        out = Math.random() < 0.5 ? p[0] + out + p[1] : out + p;
      }
      if (Math.random() < 0.4) out += '(';
      return out;
    },
    solve: (input: string) => {
      const s = input.trim();
      const stack: string[] = [];
      const match: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
      for (const ch of s) {
        if (ch === '(' || ch === '[' || ch === '{') stack.push(ch);
        else if (stack.pop() !== match[ch]) return 'false';
      }
      return stack.length === 0 ? 'true' : 'false';
    },
    starters: {
      python: `def is_valid(s: str) -> bool:\n    # Write your stack solution here\n    return False\n\nif __name__ == "__main__":\n    s = input().strip()\n    print("true" if is_valid(s) else "false")\n`,
      cpp: `#include <bits/stdc++.h>\nusing namespace std;\n\nbool isValid(string s) {\n    return false;\n}\n\nint main() {\n    string s; cin >> s;\n    cout << (isValid(s) ? "true" : "false") << '\\n';\n}\n`,
      c: `#include <stdio.h>\n#include <string.h>\n\nint isValid(const char* s) {\n    return 0;\n}\n\nint main() {\n    char s[10005];\n    if (scanf("%10004s", s) != 1) return 0;\n    printf("%s\\n", isValid(s) ? "true" : "false");\n}\n`,
      java: `import java.util.*;\n\npublic class Main {\n    public static boolean isValid(String s) {\n        return false;\n    }\n\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        if (!sc.hasNext()) return;\n        System.out.println(isValid(sc.next()) ? "true" : "false");\n    }\n}\n`,
    },
  },

  'climbing-stairs': {
    id: 'climbing-stairs',
    title: 'Climbing Stairs',
    difficulty: 'Easy',
    difficultyColor: '#34d399',
    tags: ['Dynamic Programming', 'Fibonacci'],
    description: `You are climbing a staircase. It takes <code>n</code> steps to reach the top.<br><br>Each time you can either climb <code>1</code> or <code>2</code> steps. Return how many distinct ways you can climb to the top.`,
    examples: [
      { input: 'n = 2', output: '2', explanation: '1+1 and 2' },
      { input: 'n = 3', output: '3', explanation: '1+1+1, 1+2, 2+1' },
    ],
    constraints: ['1 <= n <= 45'],
    staticTestCases: [
      { input: '2', expected: '2', label: 'n = 2' },
      { input: '3', expected: '3', label: 'n = 3' },
      { input: '10', expected: '89', label: 'n = 10' },
    ],
    generateRandomInput: () => String(Math.floor(Math.random() * 35) + 4),
    solve: (input: string) => {
      const n = Number(input.trim());
      if (n <= 2) return String(n);
      let a = 1;
      let b = 2;
      for (let i = 3; i <= n; i++) {
        const next = a + b;
        a = b;
        b = next;
      }
      return String(b);
    },
    starters: {
      python: `def climb_stairs(n: int) -> int:\n    # Write your DP solution here\n    return 0\n\nif __name__ == "__main__":\n    print(climb_stairs(int(input())))\n`,
      cpp: `#include <bits/stdc++.h>\nusing namespace std;\n\nint climbStairs(int n) {\n    return 0;\n}\n\nint main() {\n    int n; if (cin >> n) cout << climbStairs(n) << '\\n';\n}\n`,
      c: `#include <stdio.h>\n\nint climbStairs(int n) {\n    return 0;\n}\n\nint main() {\n    int n; if (scanf("%d", &n) == 1) printf("%d\\n", climbStairs(n));\n}\n`,
      java: `import java.util.*;\n\npublic class Main {\n    public static int climbStairs(int n) {\n        return 0;\n    }\n\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        if (sc.hasNextInt()) System.out.println(climbStairs(sc.nextInt()));\n    }\n}\n`,
    },
  },

  'coin-change': {
    id: 'coin-change',
    title: 'Coin Change (Minimum Coins)',
    difficulty: 'Medium',
    difficultyColor: '#fbbf24',
    tags: ['Dynamic Programming', 'Unbounded Knapsack'],
    description: `Given coin denominations <code>coins</code> and an integer <code>amount</code>, return the <strong>fewest number of coins</strong> needed to make up that amount.<br><br>If that amount cannot be made up by any combination of the coins, return <code>-1</code>.`,
    examples: [
      { input: 'coins = [1,2,5], amount = 11', output: '3', explanation: '11 = 5 + 5 + 1' },
      { input: 'coins = [2], amount = 3', output: '-1' },
    ],
    constraints: ['1 <= coins.length <= 12', '0 <= amount <= 10^4'],
    staticTestCases: [
      { input: '3\n1 2 5\n11', expected: '3', label: 'Standard Coins' },
      { input: '1\n2\n3', expected: '-1', label: 'Impossible Amount' },
      { input: '1\n1\n0', expected: '0', label: 'Zero Amount' },
    ],
    generateRandomInput: () => {
      const k = 3;
      const coins = [1, 3, 4];
      const amount = Math.floor(Math.random() * 60) + 1;
      return `${k}\n${coins.join(' ')}\n${amount}`;
    },
    solve: (input: string) => {
      const lines = input.trim().split('\n');
      const coins = lines[1].split(' ').map(Number);
      const amount = Number(lines[2]);
      const dp = new Array<number>(amount + 1).fill(amount + 1);
      dp[0] = 0;
      for (let a = 1; a <= amount; a++) {
        for (const c of coins) {
          if (c <= a) dp[a] = Math.min(dp[a], dp[a - c] + 1);
        }
      }
      return String(dp[amount] > amount ? -1 : dp[amount]);
    },
    starters: {
      python: `from typing import List\n\ndef coin_change(coins: List[int], amount: int) -> int:\n    # Write your DP solution here\n    return -1\n\nif __name__ == "__main__":\n    k = int(input())\n    coins = list(map(int, input().split()))\n    amount = int(input())\n    print(coin_change(coins, amount))\n`,
      cpp: `#include <bits/stdc++.h>\nusing namespace std;\n\nint coinChange(vector<int>& coins, int amount) {\n    return -1;\n}\n\nint main() {\n    int k; if(!(cin >> k)) return 0;\n    vector<int> coins(k);\n    for (int& c : coins) cin >> c;\n    int amount; cin >> amount;\n    cout << coinChange(coins, amount) << '\\n';\n}\n`,
      c: `#include <stdio.h>\n#include <stdlib.h>\n\nint coinChange(int* coins, int k, int amount) {\n    return -1;\n}\n\nint main() {\n    int k; if(scanf("%d", &k) != 1) return 0;\n    int* coins = malloc(k * sizeof(int));\n    for (int i = 0; i < k; i++) scanf("%d", &coins[i]);\n    int amount; scanf("%d", &amount);\n    printf("%d\\n", coinChange(coins, k, amount));\n    free(coins);\n}\n`,
      java: `import java.util.*;\n\npublic class Main {\n    public static int coinChange(int[] coins, int amount) {\n        return -1;\n    }\n\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        if (!sc.hasNextInt()) return;\n        int k = sc.nextInt();\n        int[] coins = new int[k];\n        for (int i = 0; i < k; i++) coins[i] = sc.nextInt();\n        int amount = sc.nextInt();\n        System.out.println(coinChange(coins, amount));\n    }\n}\n`,
    },
  },
};
