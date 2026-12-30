/**
 * tests/teacher.test.js
 * 老師端自動化測試 v52
 * 對應 AI_CONTEXT.md 安全性清單（截至 2026-07-02，本次測試補強對應 2026-07-06 推播子系統）
 *
 * v52（2026-12-30）：新增 T-SEC-94（單筆／批次／整學期／刪除學生後清掉舊資料）；teacher.html 同步補上
 * deleteStudent() 的 removeDeletedJournals()。具名呼叫點 109→110；執行時項數 116→117。
 *
 * v51（2026-12-30）：T-SEC-90 的統計函式清單加入 salaryPhotoKey（原本漏掉 ownerUid 不會被抓到）。
 * 項數不變。
 *
 * v50（2026-12-30）：新增 T-SEC-93，確認薪資統計查詢後正確標記「薪資單未檢查」。
 *
 * v49 修正（2026-12-29）：主頁與統計總覽改用 REST 精簡讀取（不下載薪資單照片），「薪資單尚未
 * 上傳」名單改為按「檢查薪資單」按鈕才下載（teacher.html 同步修改）。
 *   T-SEC-86／87  匯出與薪資統計改經 loadStatsJournals() 讀月記，測試改為一併覆寫它，假資料才餵得進去。
 *   T-SEC-89  新增：精簡讀取在正式資料庫實際成功（唯讀）。快速讀取壞掉時系統會自動退回舊讀法，
 *             其他測試照樣全過，只有這條會抓到。
 *   T-SEC-90  新增：主頁與統計函式讀取的月記欄位都在精簡欄位清單內。
 *   T-SEC-91  新增：薪資單按鈕——未檢查時不列名單、複製不含薪資單；按下後只列沒附照片者。
 *   T-SEC-92  新增：loadStatsJournals() 同時呼叫共用一次讀取；失敗時退回一般讀取。
 * 具名呼叫點：104→108；執行時項數：111→115。
 *
 * v48 修正（2026-12-27）：主頁三個讀取限時 5 秒改 20 秒（teacher.html），並配合主頁防呆
 * dashboardBlocked()：
 *   T-SEC-40  呼叫 copyMissingList() 前暫時設 window._dashboardReady=true、結束後還原，
 *             不依賴真實主頁是否載入成功。
 *   T-SEC-08  原本固定等 8 秒，短於新的 20 秒限時；改為等自己這次 loadTeacherDashboard()
 *             結束（最多 30 秒）再檢查遮罩。
 *   T-SEC-88  新增：_dashboardReady=false 時兩個複製名單函式不寫入剪貼簿，true 時會寫入。
 * 具名呼叫點：103→104；執行時項數：110→111。
 *
 * v47 修正（2026-11-17）：「統計總覽→薪資統計」的「薪資缺漏」納入「該月完全沒繳月記」的學生
 * （teacher.html 同步修改，見下方說明），並補上這次修改的專屬回歸測試。
 * 背景：薪資缺漏清單與 📋 複製到 LINE 的文字原本只從「已存檔月記」裡挑薪資空白的，整個月都
 * 沒繳月記的學生沒有月記文件，永遠不會出現在清單裡，也就複製不到；另外 renderSalaryAlerts()
 * 在 classAvg=0（範圍內沒有任何人填過薪資）時會提早 return，把缺漏清單一起清空（還漏重設
 * _salaryMissingPhotoGroups，造成殘留舊資料），「全班都沒繳」正是最需要複製提醒的情境。
 * 修法：新增共用純函式 computeNotSubmittedSalaryJournals()（名冊 × 該學期截止日已過的月份
 * − 已存在的月記文件，判斷基準跟主頁「已逾期未達標」一致：closeDate 當天 23:59 台灣時間已過），
 * 畫面（loadSalaryStats()）與 Excel「薪資異常提醒」（exportAllStatsExcel()）共用同一份，避免
 * 兩邊各自演化而不同步；畫面標「未繳月記」、複製文字在座號後加註「（未繳月記）」。
 * 第一版只修了畫面／複製，漏了 Excel「薪資異常提醒」工作表（仍只掃已存檔月記），使用者複查
 * 發現畫面與 Excel 口徑不一致，才補上 Excel 並抽成共用函式——這條測試的 T-SEC-86 特別驗證
 * 兩邊都呼叫同一個函式、且「截止日已過」的判斷不得在呼叫端各自再寫一份。
 *   T-SEC-84  真執行 computeNotSubmittedSalaryJournals()（純函式，用固定 now 參數，不受執行
 *             當下日期影響；共用函式不存在時明確失敗而非靜默 skip，避免「尚未部署」或
 *             「被誤刪」變成看起來通過，T-SEC-86 同）：已過期月份且沒有月記才列入；已繳／尚在期限內／沒設 closeDate／
 *             別學期名冊皆不列入；截止日當天 10:00 不列入、隔天 00:00（台灣時間）才列入；
 *             名冊／截止日為 null 或空陣列時安全回傳空陣列。
 *   T-SEC-85  真執行 renderSalaryAlerts()＋copySalaryMissingList()：classAvg=0 時缺漏箱與
 *             複製按鈕仍顯示、殘留的 _salaryMissingPhotoGroups 被重設；畫面有 3 處「未繳
 *             月記」標籤；複製文字標註「（未繳月記）」；已交但薪資空白者只列座號不加註；
 *             沒有未繳月記時維持原本說明句（攔截 navigator.clipboard.writeText，比照 T-SEC-40）。
 *   T-SEC-86  真執行 exportAllStatsExcel()：暫時覆寫 firebase_funcs 三個讀取函式、
 *             getStatsDateRange()、loadRosterStudentsForSemesters() 與 XLSX.writeFile()（不碰
 *             真實資料、不真的下載），讀回「薪資異常提醒」工作表驗證未繳月記有被列入；另以
 *             codeOnly() 過濾註解行後確認 loadSalaryStats()／exportAllStatsExcel() 皆呼叫共用
 *             函式、且都沒有私有的 T23:59:59+08:00 判斷（陷阱19 的過濾做法）。
 *   T-SEC-87  真執行 loadSalaryStats()：覆寫 firebase_funcs 讀取、getStatsDateRange()、
 *             populateCompanyFilter()、renderSalaryStatsFromCache() 攔截資料來源輸出，驗證
 *             依名冊合成、套用日期範圍、不混入別學期名冊、allActiveJournals 不被合成項目
 *             污染、公司篩選清單納入只有未繳學生才有的公司。
 * 測試資料刻意用 109 學年度（2020）／2099 的截止日，或直接傳入固定 now 參數，確保不論測試
 * 何時執行，「已過」與「未過」的判斷結果都不會變，不引入新的時間相依間歇性失敗。
 * 開發階段用 acorn 從修改後的 teacher.html 逐字抽出真實函式，在 Node vm 內以同一組情境驗證
 * 過畫面、複製文字、Excel 與資料來源，並對照原始（修改前）teacher.html 確認這些情境在舊版
 * 會正確失敗；仍屬沙盒層級驗證，待使用者本機 Step2_RunTests.bat 的真實瀏覽器執行結果確認。
 * 具名呼叫點：99→**103**；執行時項數：106→**110**（四條皆非迴圈產生，各自 +1；99 為本檔案
 * 目前實際的 `await test(` 行數，其中 T-03～T-10 由迴圈產生 8 條，故執行時 = 99-1+8 = 106）。
 * `student_test.js` 本輪未異動（問題只存在於 `teacher.html`）。
 *
 * v46 修正（2026-10-23）：T-SEC-40（copyMissingList() 複製文字不含姓名）第三次修正「時好時壞」。
 * 前兩次（2026-07-18／2026-07-23）修的是「copyMissingList() 當時為 async、讀取全域資料前夾著
 * await getDoc()，背景 loadTeacherDashboard() 會蓋掉合成資料」的競態，做法是先觸發 dashboard
 * 載入再等它完成。但 2026-08-04 起 copyMissingList() 已改為單純同步函式，該競態已不存在，
 * 殘留的「等 window._missingWithCount 變回陣列（最多 15 秒）」反而成為唯一失敗來源——
 * loadTeacherDashboard() 三個 Firestore 查詢任一個超過 5 秒 withTimeout 就會進 catch、永遠
 * 不寫入該變數，測試便空等逾時。本次改為完全不觸發也不等待 loadTeacherDashboard()，同一個
 * 同步回合內覆寫合成資料並呼叫 copyMissingList()；並新增前提檢查（copyMissingList() 不得含
 * async／await），日後若又變回非同步版本會明確失敗而非變成新的間歇性失敗。
 * 測試項數不變（只修改既有 T-SEC-40，未新增／刪除測項）。
 *
 * v45 修正（2026-10-23）：月記總覽新增「排序」下拉選單，預設改為「月份倒序」（最新月份在前）；
 * filterAndSortJournals() 新增第5參數 sortMode，並新增共用純函式 sortJournalsBy()。
 * T-SEC-72 原本不帶模式呼叫、預期 7,12,1，依賴的是舊預設（座號→月份順序）；新預設下
 * 實際回傳 1,12,7 是預期行為（學期時序的遞減，裸數字遞減會是 12,7,1），不是退回裸數字
 * 比較。已改為明確傳入 month-asc／month-desc／seat 三種模式分別斷言，並確認選單 markup
 * 的預設選項是 month-desc（不依賴執行當下頁面上選單的狀態）。
 *   T-SEC-83  真執行 sortJournalsBy()：month-desc／month-asc／updated／submitted 四種
 *             模式的順序、updatedAt 缺資料退回 submittedAt、兩者皆缺排最後、不更動傳入陣列。
 *
 * v44 修正（2026-09-07）：稽核發現另外兩個跟已修復的 saveJournal()（student.html）
 * 架構完全相同的雙擊重入問題——showLoading() 都要等到第一個 await 之後才呼叫，這段
 * 窗口完全沒有鎖，快速雙擊會讓函式被重新呼叫一次、跟第一次同時執行：
 * - saveStudent()（「新增/編輯學生」Modal「💾 儲存」按鈕）：await
 *   getActiveRosterSemester() 在 showLoading() 之前。雙擊時兩次呼叫讀到的表單值
 *   相同，updateSelectedTermSnapshot() 的 mutator 是純函式，最終寫入內容仍會收斂
 *   一致，不會存錯人，但會多打兩次 Firestore 讀寫（資源浪費類問題）。
 * - batchImportPhotos()（「批次匯入大頭照」「⬆️ 開始上傳」按鈕）：await
 *   getRosterForSelectedTerm() 在 showLoading() 之前，且 input.value 要等到函式
 *   結尾才清空。雙擊會讓同一批檔案被壓縮、上傳到 Cloudinary 兩次（浪費API額度）；
 *   更值得注意的是 Phase 2 對 students/{id} 的逐筆 updateDoc 跟對 roster 快照的
 *   整包覆寫是兩條各自獨立的非同步路徑，雙擊時兩邊各自產生一個新的 Cloudinary URL
 *   （同一張圖重新上傳不會沿用舊網址），這兩條路徑交錯完成的話，students 文件跟
 *   roster 快照對「這個學生的照片網址」可能出現短暫不一致——雖然照片內容相同、
 *   使用者看不出來，但已經是兩份本該同步的資料來源真的分岔，不只是多做白工。
 * 修法：比照 saveJournal() 同一套模式——把鎖（saveBtn.disabled／importBtn.disabled）
 * 搬到函式最前面，第一個 await 之前（甚至同步驗證之前，反正驗證失敗一樣會在 finally
 * 解鎖），用它本身當重入防護（if(btn?.disabled) return;）；外層 try/finally 統一
 * 保證解鎖恰好執行一次，不論函式從哪個 return 離開。兩個按鈕原本都沒有 id，已分別
 * 補上 save-student-btn／batch-import-btn 供測試與程式碼定位。
 * 這兩個發現是在查完 saveJournal() 修復後，使用者要求「檢查其他存檔/送出按鈕是否有
 * 同一種問題」時，系統性掃描所有綁定在 onclick 上的 async 函式（比較「最早的保護
 * 動作——disabled 鎖或 showLoading()」跟「第一個 await」的原始碼位置先後）找到的；
 * 同一輪掃描也發現 activateSelectedTermRoster()／copyPreviousTermRoster()（同一種
 * 漏洞但前面卡著 confirm() 對話框，雙擊只會連續跳出兩次確認對話框，不會靜默重複
 * 寫入，嚴重度較低）與 saveStorageUsage()／saveStorageThreshold()（完全沒有鎖，但
 * 寫入的是冪等的單一數值，風險很低）——這三類經使用者確認後判定先不處理，本輪只修
 * saveStudent()／batchImportPhotos() 這兩個跟 saveJournal() 最像的案例。
 * updateSelectedTermSnapshot()／saveTermRosterSnapshot() 本身「整包讀出陣列→本地
 * 修改→整包寫回」的非原子性架構問題（跟本次雙擊重入是不同類、更深層的競態——就算
 * 修好單顆按鈕的雙擊防護，同一分頁內「動作A的鎖還沒生效時使用者去點了動作B」這個
 * 窗口依然存在，因為A、B兩顆按鈕各自的鎖是獨立的）本輪不處理，除非未來真的有多老師
 * 同時管理名單的情境才需要在 updateSelectedTermSnapshot() 本身加版本比對。
 *   T-SEC-81  真執行 saveStudent()：暫時覆寫 getActiveRosterSemester()／
 *             updateSelectedTermSnapshot()／syncActiveRootFromRoster()（皆避免真正
 *             碰 Firestore）與 closeModal()／loadStudentsTable()／
 *             loadExportStudents()（no-op，避免不需要的畫面副作用），填入合法表單
 *             值後同步呼叫兩次 saveStudent()（模擬雙擊），驗證：①第一次呼叫後
 *             save-student-btn.disabled 已同步變 true（鎖在第一個 await 之前，不是
 *             函式中段）；②updateSelectedTermSnapshot() 只被呼叫 1 次（第二次呼叫
 *             被 guard 擋下）；③兩次呼叫都結束後 disabled 恢復 false（finally 正確
 *             解鎖）。
 *   T-SEC-82  真執行 batchImportPhotos()：用 DataTransfer 模擬選取一個檔名
 *             「97.jpg」的檔案，暫時覆寫 getRosterForSelectedTerm()／
 *             compressImageFile()／uploadToCloudinary()／firebase_funcs.updateDoc()／
 *             updateSelectedTermSnapshot()（皆避免真正壓縮/連線Cloudinary/寫入
 *             Firestore，並各自計數呼叫次數），同步呼叫兩次 batchImportPhotos()
 *             （模擬雙擊），驗證：①鎖在第一個 await 之前就同步生效；②Phase 1
 *             （compressImageFile／uploadToCloudinary）與 Phase 2（updateDoc／
 *             updateSelectedTermSnapshot）皆只各執行 1 次，不是 2 次（不只驗證鎖
 *             本身生效，也直接驗證「Cloudinary 重複上傳」與「兩份資料來源短暫不
 *             一致」這兩個實際後果確實被消除）；③兩次呼叫都結束後 disabled 恢復
 *             false。
 * 開發階段已用 acorn AST 掃描（同一套用來找出這兩個bug的工具）重新掃描修復後的
 * teacher.html，確認 saveStudent()／batchImportPhotos() 皆變成
 * protected(before-1st-await)，其餘所有 onclick 綁定的 async 函式狀態與修復前
 * 完全相同（含刻意不處理的 activateSelectedTermRoster() 等），確認沒有動到不該動
 * 的地方；4 個 <script> 區塊皆重新通過 acorn 語法解析。另外用 jsdom + Node vm，
 * 從修法前／後兩版 teacher.html 逐字抽取這兩個函式本體，把跟 T-SEC-81／T-SEC-82
 * 完全相同的斷言分別跑在兩版上交叉驗證：修好版本兩者皆
 * disabledRightAfterFirstCall=true、寫入類呼叫次數皆為1、disabledAfterBothSettle=
 * false；原始版本兩者皆 disabledRightAfterFirstCall=false，且 saveStudent() 的
 * updateSelectedTermSnapshot() 呼叫2次、batchImportPhotos() 的
 * compressImageFile()／uploadToCloudinary()／updateDoc()／
 * updateSelectedTermSnapshot() 皆各呼叫2次——精確重現雙擊會讓整個流程重複跑一次的
 * 症狀，確認斷言真的有鑑別力，不是巧合通過。這只是沙盒層級驗證，仍待使用者本機
 * `Step2_RunTests.bat` 的真實執行結果確認。
 * 具名呼叫點：96→**98**；執行時項數：103→**105**（T-SEC-81／T-SEC-82 皆非迴圈
 * 產生，各自 +1）。
 * `student_test.js` 本輪未異動——這兩個bug只存在於 `teacher.html`（student.html
 * 的 saveJournal() 已在先前修過）。
 *
 * v43 修正（2026-09-06）：補上 v42 changelog 遺留的一個文件準確性錯誤，並實際修正
 * comment-modal 本身——v42 那次的敘述寫「（comment-modal）該處已用 requestToken 手法
 * 修過（本輪之前）」，但查證後確認這句話**不正確**：comment-modal 當時只有分析與建議
 * 修法，程式碼裡從未真的被實作過（`grep requestToken` 在 `openCommentModal()`／
 * `_openCommentModalWithUid()` 完全沒有命中）；v42 只把同一套手法套用到
 * `add-student-modal`，卻在敘述裡誤用「comment-modal 已經修好」當參照點。這次連本輪
 * 一併把 comment-modal 本身也修正，兩件事一起記錄。
 *
 * 修法：`openCommentModal()` 每次呼叫都建立一個新的 `requestToken`（全新物件參考，
 * 天生唯一），直接存進 `_currentCommentJournal` 本身（不像 `add-student-modal` 另開
 * 一個獨立全域變數，因為「這次點擊的目標」跟「這次點擊的 token」本來就是同一時間點
 * 產生、天生綁在一起的一組資訊）；`_openCommentModalWithUid()` 新增第六個參數
 * `requestToken`，`.then()`／`.catch()` 兩個分支寫畫面前都先確認
 * `_currentCommentJournal?.requestToken` 是否仍是自己這次拿到的那個——不是的話代表
 * 已經被更新的請求取代，直接放棄，不寫畫面、也不彈出 Modal。`saveTeacherComment()`
 * 不需要異動——它本來就是解構 `_currentCommentJournal` 讀 `seatNo`/`semester`/
 * `month`/`ownerUid`，多一個 `requestToken` 欄位不影響解構結果。
 *   T-SEC-79  真執行 openCommentModal()：暫時覆寫 firebase_funcs.getDoc（比照既有
 *             T-SEC-69 對 firebase_funcs.deleteDoc 的做法）用呼叫次數控制回應延遲，
 *             模擬老師快速連點「座號__t79a__留評語」（60ms才回）緊接著「座號__t79b__」
 *             （10ms就回）：驗證 `_currentCommentJournal` 與畫面最終都正確停在
 *             __t79b__、openModal() 只被呼叫1次。
 *   T-SEC-80  真執行 openCommentModal()：驗證 `.catch()` 分支也有同一道守門（不是
 *             只補了 `.then()`）——先點的座號__t80a__查詢刻意讓它60ms後失敗
 *             （reject），後點的座號__t80b__10ms後成功並顯示評語/回覆內容，驗證
 *             __t80a__較慢回來的失敗回呼不會把__t80b__已經顯示的內容清空。
 * 開發階段用 jsdom 直接從修好後與修法前兩份 teacher.html 逐字抽取
 * `openCommentModal()`／`_openCommentModalWithUid()` 本體交叉驗證：修好版本兩情境
 * （`.then()`搶跑／`.catch()`搶跑）皆正確通過；原始版本兩情境皆正確重現「畫面顯示
 * 座號01、但`_currentCommentJournal`已經是座號02」（Scenario A）與「較快的成功顯示
 * 被較慢的失敗回呼清空」（Scenario B）的症狀並使斷言失敗，確認斷言有鑑別力。這只是
 * 沙盒層級驗證，仍待使用者本機 `Step2_RunTests.bat` 的真實執行結果確認。
 * `student_test.js` 本輪未異動——comment-modal 只存在於 `teacher.html`。
 *
 * v42 修正（2026-09-06）：使用者稽核 comment-modal（老師留評語）發現一個「開兩次之間
 * 互相搶跑」的競態——openCommentModal() 同步立刻把 _currentCommentJournal（存檔目標）
 * 蓋成最新一次點擊的學生，但 _openCommentModalWithUid() 的 getDoc().then() 回呼無條件
 * 覆寫畫面（標題/姓名/評語文字框），若「先點但後回」的舊請求晚到，畫面顯示的學生會跟
 * 實際存檔目標不一致，評語可能存錯人。**⚠️ 2026-09-06（v43）事後訂正：這裡當時寫「該處
 * 已用 requestToken 手法修過（本輪之前）」是不正確的敘述——comment-modal 當時只有
 * 分析／建議，程式碼從未真的被修正過，直到 v43 才實際修正，見上方 v43 條目。**
 * 使用者接著要求比照同一個角度，把其餘四個 Modal（photo-modal／add-student-modal／
 * t-batch-delete-modal／import-modal）也逐一查一遍是否有同款問題。逐一讀原始碼後確認：
 * - photo-modal（openPhotoModal()）：全程同步，無 await，不受影響。
 * - t-batch-delete-modal（confirmTeacherBatchDelete()）：全程同步（讀勾選 checkbox→
 *   組 journals 陣列→綁定 confirm 按鈕 onclick 皆在同一個同步區塊完成），不受影響。
 * - import-modal（openImportModal()／importStudents()）：不依賴「先設定、後由非同步
 *   回呼寫入」的共用目標變數，importStudents() 存檔時直接讀當下 textarea 內容，不受
 *   這個模式影響（另有一個不同性質、範圍更廣的 updateSelectedTermSnapshot() 併發覆寫
 *   疑慮，不在本次處理範圍）。
 * - **add-student-modal（editStudent()）：有結構不同、嚴重度較低的同類問題**。
 *   editStudent(seatNo) 內部 `await getRosterForSelectedTerm()` 有非同步空窗，原本
 *   await 後無條件寫入表單欄位。跟 comment-modal 的關鍵差異：`modal.dataset.editId`
 *   是跟其他欄位在同一個同步區塊、await 之後才一起寫入（不像 `_currentCommentJournal`
 *   在點擊當下就先同步設定），且全檔案確認 `dataset.editId` 從未被讀取過——
 *   saveStudent() 存檔時直接讀 `add-seat` 輸入框當下的值，不依賴這個欄位。因此不會
 *   出現「畫面顯示A、實際存進B」的靜默錯置；殘留風險是較慢回來的舊請求會把使用者
 *   正在編輯中途的表單輸入悄悄蓋掉（資料遺失，不是存錯人）。修法：比照
 *   openCommentModal()/_openCommentModalWithUid() 的 requestToken 手法——
 *   editStudent() 與 openAddStudentModal()（新增學生）共用一個全域
 *   `_addStudentModalRequestToken`，每次呼叫都換一個新物件參考；editStudent() 的
 *   await 結束後先確認 token 是否仍是自己那個，不是就直接放棄，不寫欄位、也不重新
 *   彈出 Modal。
 *   T-SEC-77  真執行 editStudent()：暫時覆寫 getRosterForSelectedTerm()（用呼叫次數
 *             控制回應延遲，模擬「先點但後回」）與 openModal()（記錄呼叫次數），
 *             模擬老師快速連點「座號01編輯」（60ms才回）緊接著「座號02編輯」
 *             （10ms就回）：驗證最終欄位顯示座號02（不是被較慢的01覆蓋回去）、
 *             modal.dataset.editId 為02、openModal() 只被呼叫1次（舊請求真的放棄，
 *             沒有連「重新彈出Modal」都做了一次）。
 *   T-SEC-78  真執行 editStudent() 與 openAddStudentModal() 的競態：老師點了座號01
 *             的「編輯」（getRosterForSelectedTerm() 60ms才回）、在回來前改點「新增
 *             學生」，驗證較慢回來的舊 editStudent(01) 資料不會把已經清空、準備讓
 *             老師填寫新學生的表單悄悄改填回舊學生資料，editId 維持空字串，
 *             openModal() 只被呼叫1次（來自「新增學生」，不是舊請求）。
 * 開發階段已用純 Node（不含 DOM）模擬同一套 requestToken 判斷邏輯與非同步排序，對
 * 「修好版本」與「修法前的原始邏輯」分別跑過同一套斷言交叉驗證：修好版本兩個情境皆
 * 正確通過；套在原始邏輯上，兩個情境皆正確重現「舊請求覆蓋新選擇／覆蓋新增表單」的
 * 症狀並使斷言失敗——確認斷言本身有鑑別力，不是巧合通過。**這只是沙盒層級的邏輯
 * 交叉驗證，不是在真實瀏覽器對已部署網站執行；仍待使用者本機 Step2_RunTests.bat
 * 的真實執行結果確認，包含最終的具名呼叫點／執行時項數統計**（本檔案在此之前已是
 * v41／T-SEC-76，本輪新增 T-SEC-77／T-SEC-78 兩條，皆非迴圈產生，具名呼叫點與執行時
 * 項數應各自 +2）。student_test.js 本輪未異動——add-student-modal／editStudent() 只
 * 存在於 teacher.html，student.html 沒有對應功能。
 *
 * v41 修正（2026-09-05）：與 student_test.js 的 v45 對稱——使用者自行稽核找到一組
 * 監聽器疊加 bug，橫跨 student.html／teacher.html 共4處，完整背景（含 3 個學生端
 * 圖表函式的細節、使用者原先建議的 bind-once 旗標寫法為何行不通）見該檔案同日
 * changelog。這裡只記錄 teacher.html 側的第4處：`renderSalaryLineChart()`（薪資趨勢
 * 折線圖）手機版「假捲軸」分支用 `legendEl.addEventListener('scroll', updateThumb)`
 * 綁定捲動同步邏輯，`legendEl` 是寫死在 HTML 裡、只被 `innerHTML=''` 清空子內容而不會
 * 被砍掉重建的永久節點，每次 `renderSalaryLineChart()` 重跑（篩選公司／切換日期範圍等
 * 查詢條件變更都會整個函式重跑一次）都會再疊加一個新的 scroll 監聽器、從未清除。
 * **性質跟 student.html 那 3 處不完全一樣**：`track`／`thumb`／`legendEl` 三者都是
 * 永久節點，`updateThumb` 讀的是呼叫當下即時的 `scrollTop`／`scrollHeight`／
 * `clientHeight` 等屬性，不像 `tipEl` 那樣每次重繪都是全新節點——這裡即使真的用
 * bind-once 旗標寫法也不會出錯（不會有「handler 停在舊節點」的退化風險），只是不如
 * 屬性指派簡潔、還要多維護一個旗標變數。改用 `legendEl.onscroll = updateThumb`（DOM
 * Level 0 屬性指派，同一屬性只能存一個 handler，指派新的自動取代舊的）取代
 * `addEventListener()`，跟 student.html 那 3 處使用同一套修法手段，維持兩端一致。
 *   T-SEC-76  真執行 renderSalaryLineChart()：直接呼叫（不透過
 *             renderSalaryStatsFromCache()），暫時覆寫 window.innerWidth 強制觸發
 *             手機版分支；對 legendEl.addEventListener 暫時包一層 spy，重繪3次後
 *             確認 scroll 監聽器沒有疊加成3個。
 * 開發階段已用 Node + jsdom（AST 解析定位函式邊界）對修法前原始碼／修法後程式碼分別
 * 跑過同一套斷言交叉驗證：原始碼正確顯示3次疊加；修好版本 0 次
 * addEventListener('scroll') 呼叫、改用 onscroll 屬性正確綁定。另外用本機 HTTP
 * server + 真實 headless Chromium（非 jsdom 近似）對兩個版本各跑一次交叉確認，結果
 * 與 jsdom 一致。與 student.html 側的 S-SEC-66 使用同一套驗證方法論。
 *
 * v40 修正（2026-09-03）：使用者複查「薪資明細」表格時發現，第二十二節「跨學期座號
 * 合併問題」修法當時列出的 5 處裡漏了這一張表——`renderSalaryStatsFromCache()` 裡
 * 「學生薪資總覽」表格已經改用 `seatDisplayWithSemester(s.seatNo, s.semester,
 * collidingSeatNos)` 顯示座號（撞號才加註學期，如「01（115-1）」），但緊接著同一個
 * 函式裡的「薪資明細」表格座號欄位仍直接顯示裸 `j.seatNo`，沒有沿用同一次已經算好
 * 的 `collidingSeatNos`。修法：座號欄位改呼叫 `seatDisplayWithSemester()`，其餘欄位
 * （姓名／公司／月份／金額）不變。**同時釐清一個文件落差**：使用者提出「薪資統計／
 * 工作類型」頁籤是否真的「預設空白→橫跨全部學期」，經追蹤 `initStatsDateSelects()`
 * （路由切到 t-stats／t-journals／t-export 任一分頁時就會執行）確認：欄位若還是空的
 * 會被自動帶入「目前學期」起訖日，只有使用者事後手動清空或擴大範圍才會出現跨學期
 * 資料——第二十二節原文只強調「欄位沒有寫死的 HTML value」，沒提到這個自動帶入
 * 步驟，容易讓人誤以為橫跨全部學期是預設就會看到的畫面。這不影響修法本身的必要性
 * （手動清空/擴大範圍是真實會發生的操作路徑），完整說明見 AI_CONTEXT_狀態.md 對應
 * 章節。
 *   T-SEC-75  真執行 renderSalaryStatsFromCache()（比照既有 T-SEC-73 覆寫下游5個
 *             渲染函式＋getSelectedCompanies 的隔離做法）：座號01橫跨114-2／115-1
 *             兩學期時，兩筆分別正確加註「01（114-2）」／「01（115-1）」；座號02
 *             無撞號的對照組維持裸座號「02」，確認修法沒有誤傷正常情境。
 * 開發階段已用 Node 直接從實際 teacher.html 抽取 computeCollidingSeatNos()／
 * seatDisplayWithSemester() 本體，真執行驗證撞號情境下的座號顯示格式，確認邏輯
 * 正確後才寫入測試斷言。
 *
 * v39 修正（2026-09-03）：與 student_test.js 的 v42 對稱——第1學期跨年（12月→隔年1月）
 * 月份排序錯誤，使用者回報並經逐一核對程式碼確認屬實，完整背景見該檔案同日
 * changelog／AI_CONTEXT_狀態.md 對應章節。teacher.html 除了跟 student.html 對稱的裸
 * 數字排序寫法，額外有5處用字串拼接排序（String(month).padStart(2,'0') 後
 * localeCompare()），本質是同一種bug，這次一併修正。新增共用純函式
 * monthOrderInSemester(semester, month)（teacher.html 獨立一份，同名不 import，比照
 * 專案既有慣例），取代 loadTeacherDashboard()（已逾期未達標／跨月待複審兩處）／
 * getTeacherJournalMonthRangeLabel()／exportAllStatsExcel()（主排序＋Excel「月記清單」
 * 工作表兩處）／renderSalaryStatsFromCache()（「薪資明細」表格）／
 * filterAndSortJournals()（月記總覽）／exportSemesterPDF()／exportStudentPDF() 共9處
 * 排序。monthOrderInSemester() 內部對缺失/非法 semester 做防呆，理由同 student.html。
 *   T-SEC-70  對稱 S-SEC-61：真執行 monthOrderInSemester()（teacher.html 獨立一份），
 *             同一套驗證（時序遞增、1月晚於12月、未知月份回傳99、防呆不拋例外）。
 *   T-SEC-71  對稱 S-SEC-62：真執行 getTeacherJournalMonthRangeLabel()，重現使用者
 *             原始回報bug情境（12月＋1月範圍標籤顛倒）。
 *   T-SEC-72  真執行 filterAndSortJournals()（月記總覽篩選排序，函式本身註解已明確
 *             標示「在前端執行，不走網路」）：驗證同一學期內7月／12月／1月排序時序
 *             正確為 7,12,1。
 *   T-SEC-73  真執行 renderSalaryStatsFromCache()（比照既有 T-SEC-59 覆寫下游5個渲染
 *             函式＋getSelectedCompanies 的隔離做法）：驗證「薪資明細」表格同一學生
 *             橫跨12月與隔年1月時，月份排序時序正確。
 *   T-SEC-74  靜態比對 loadTeacherDashboard()／exportAllStatsExcel()／
 *             exportSemesterPDF()／exportStudentPDF()：確認皆已改用
 *             monthOrderInSemester()，不再殘留裸數字或 padStart 字串拼接排序（這幾處
 *             因會讀 Firestore／DOM 且函式體龐大，比照既有 T-SEC-53／T-SEC-62 取捨，
 *             改用靜態比對而非真執行覆寫）。
 * 開發階段已用 Node 直接從實際 teacher.html 逐字抽取（括號配對，非天真 regex）上述
 * 函式本體，對修好版本與原始未修復版本分別跑過一輪同一套斷言，確認新斷言在原始版本
 * 上正確 fail、在修好版本上正確 pass。**以上沙盒驗證無法取代使用者本機
 * Step2_RunTests.bat 對已部署正式網站的真實執行結果，待其確認。**
 *
 * v38 修正（2026-08-31）：使用者提供的一輪程式碼稽核，確認並修復兩項問題（皆純前端
 * 修法，未異動 rule.txt）：
 * ①與 student_test.js 的 v40（S-SEC-56／S-SEC-57）對稱：pdfJournalBlock()（PDF匯出）
 * 仍用 `Number.isFinite(Number(j.salary))` 判斷薪資「有沒有填」，Number(null)===0 且
 * isFinite(0)===true，導致「完全沒填」的月記在PDF裡被誤判成「已填0元」，顯示成
 * 「0 元」而非「-」。對照組：本檔案自己的 renderJournalCard()（6225行，
 * `j.salary != null`）與所有薪資統計 filter 本來就寫對，純粹是這一處顯示函式沒跟上
 * 08-30 那次修法（見 v35 changelog）。修法：改用跟 renderJournalCard() 一致的
 * `j.salary != null` 判斷。
 * ②executeTeacherBatchDelete()（批次刪除）原本用 `journals.slice(0, success)` 從本地
 * 快取移除「已刪除」的項目，隱含假設「刪除失敗的項目一定排在陣列尾端」——只有每次失敗
 * 都恰好發生在迴圈最後才成立。若中間某一筆失敗（例如5筆刪除、第2筆失敗、其餘4筆成功，
 * success=4），slice(0,4) 會保留陣列前4筆：把「第2筆（失敗）」誤標成已刪除、同時漏標
 * 「第5筆（真正刪除成功）」。實際影響有限（loadTeacherJournals() 緊接著會重新從
 * Firestore 同步，快取狀態幾乎立即自動修正），短暫視窗內主要風險是
 * loadSalaryPhotoOnDemand() 可能查不到實際仍存在的月記。修法：改用 deletedJournals
 * 陣列逐筆追蹤真正刪除成功的項目，取代 slice(0, success) 的順序假設。
 *   T-SEC-68  對稱於 S-SEC-57：真執行 pdfJournalBlock()，回傳 pdfmake 內容陣列，直接
 *             呼叫並在陣列裡找「本月薪資」那一項文字比對。null 顯示「本月薪資：-」、
 *             0 顯示「本月薪資：0 元」、500 顯示「本月薪資：500 元」（刻意選不需要
 *             千分位逗號的數字，避免斷言依賴 toLocaleString() 的 locale 格式化細節）。
 *   T-SEC-69  真執行 executeTeacherBatchDelete()：暫時覆寫 firebase_funcs.deleteDoc
 *             （讓中間一筆依 docRef.path 判斷刻意失敗、其餘完全不轉發給真正的
 *             deleteDoc）與 loadTeacherJournals()（no-op，避免函式結尾的真正重新整理
 *             蓋掉這次要驗證的中間狀態），餵三筆假 seatNo/semester/ownerUid 的合成
 *             資料＋一筆不在刪除範圍內的對照組，驗證：真正刪除成功的第1、3筆從快取
 *             移除，模擬失敗的第2筆仍留在快取，範圍外的對照組不受影響——這组斷言直接
 *             對應 slice(0, success) 那個bug會誤判的兩個方向（誤標失敗項目已刪除／
 *             漏標排在後面的成功項目）。
 *
 * v37 修正（2026-08-30）：接續 v36 同一輪登入流程稽核當時一併發現、稍後才補上測試的
 * 第三項問題，與 student_test.js 的 v39 對稱新增：new GoogleAuthProvider() 完全沒有
 * 網域限制——使用者按下「用 Google 登入」時，Google 自己跳出來的帳號選擇畫面會列出
 * 裝置上任何已登入過的帳號，不分校內外，最常撞到這條路的是裝置上同時登過個人 Gmail
 * 跟學校帳號的合法使用者，選錯很自然。選了非校網域帳號後，整趟「跳出 Google 頁面→
 * 選帳號→授權→跳回網站」都會白走一次，才在終點被 handleTeacherLoginUser() 的
 * SCHOOL_DOMAIN 檢查打回票。修法：provider.setCustomParameters({ hd:
 * 'tcivs.tc.edu.tw' })——hd（hosted domain）是 OAuth 標準參數，提前告訴 Google 自己
 * 的畫面「該選哪個網域的帳號」，把「選錯」盡量攔在起點。這只是 UX 優化、不是安全
 * 邊界（官方文件寫明使用者仍可在 Google 畫面點「使用其他帳戶」手動繞過），真正的
 * 資料安全邊界從頭到尾都是 rule.txt 的 schoolUser()，不受這個參數影響、繼續照舊
 * 運作；app 端 SCHOOL_DOMAIN 檢查與 onAuthStateChanged 也都不動。與 student_test.js
 * 的 S-SEC-55 對稱。
 *   T-SEC-67  對稱於 S-SEC-55：provider 是 <script type="module"> 裡的區塊變數，
 *             不掛在 window 上，比照 T-SEC-65 對 onAuthStateChanged callback 的
 *             做法，對整份頁面 inline <script> 原始碼文字定位
 *             const provider = new GoogleAuthProvider(); 這行呼叫語法本身的位置，
 *             往後取一段視窗，過濾註解後確認 provider.setCustomParameters({...})
 *             真的被呼叫、且 hd 值正確為 'tcivs.tc.edu.tw'。不驗證 Google 帳號選擇器
 *             實際行為——那完全發生在 Google 自己的伺服器/畫面上，自動化測試接觸
 *             不到，這裡只能防止這行程式碼未來重構時被悄悄拿掉或打錯字，跟
 *             T-SEC-65／T-SEC-66 同一種「防止已知修法被悄悄回退」的定位，不是行為
 *             驗證；真正驗證 hd 是否有效仍需實機用真實校內帳號登入一次。
 *
 * v36 修正（2026-08-30）：一輪針對兩端登入流程的稽核（popup/redirect fallback 本身
 * 維持不動，發現的是另外兩個共同存在於 student.html／teacher.html 的問題，皆純前端
 * 修法，未異動 rule.txt；與 student_test.js 的 v38 對稱新增）：
 * ①onAuthStateChanged 的 callback（自動恢復登入）原本另外重寫一份跟
 * handleTeacherLoginUser() 幾乎一樣的驗證邏輯（查 /admins/{uid}／emailKey、判斷是否
 * 有老師權限等），兩處已經各自演化出落差——「非校內信箱」分支這裡原本只 signOut()
 * 沒有 toast 說明原因，使用者會被靜默登出；「沒有老師權限」分支這裡原本只
 * hideLoading() 也沒有 toast（對照 handleTeacherLoginUser() 會顯示「❌ 您沒有老師
 * 權限，請聯絡系統管理員」）。修法：改為直接呼叫 handleTeacherLoginUser()，單一事實
 * 來源。
 * ②googleTeacherLogin() 把 signInWithPopup() 本身的失敗跟 handleTeacherLoginUser()
 * 之後的驗證失敗（例如 Firestore 讀取逾時，withTimeout() 拋出的是普通 Error、沒有
 * .code）混在同一個 catch 處理，導致 Google 登入本身明明已經成功、只是接下來驗證
 * 階段網路逾時，卻被誤判成「popup 失敗」而自動觸發一次 signInWithRedirect()。修法：
 * 拆成兩層 try/catch；teacher.html 原本就有 finally{ hideLoading() }（student.html
 * 原本沒有，已同步補上），這裡確認拆開後這層 finally 仍然保留。
 *   T-SEC-65  對稱於 S-SEC-53：onAuthStateChanged 的 callback 是匿名 inline arrow
 *             function，改對整份頁面 inline <script> 原始碼文字定位呼叫語法本身的
 *             位置，取足夠涵蓋整個 callback 的視窗，用四重訊號交叉驗證：①視窗內確實
 *             呼叫 handleTeacherLoginUser(user)；②視窗內完全沒有 signOut( 字樣；
 *             ③全域計算 handleTeacherLoginUser() 內部才有的查詢語句只出現1次；④視窗
 *             內不再獨立宣告 `let isAdmin = false`（舊邏輯自己判斷權限的特徵變數，
 *             這個判斷現在完全交給 handleTeacherLoginUser() 內部處理）。
 *   T-SEC-66  對稱於 S-SEC-54：直接呼叫 googleTeacherLogin.toString()，找到
 *             await handleTeacherLoginUser(...) 呼叫位置切成前後兩段，確認
 *             startTeacherRedirectLogin() fallback 只出現在呼叫之前、呼叫之後找不到，
 *             呼叫後緊接獨立 catch(e)，且 finally{ hideLoading() } 仍然存在（拆開兩層
 *             try/catch 過程中沒有被誤刪）。不真執行，理由同 T-SEC-33／T-SEC-35 對這個
 *             函式的既有測試作法。新增前已用 node 直接抽取兩份檔案修法前／後的函式
 *             原始碼跑過同一套斷言，確認舊碼會正確觸發失敗、新碼會正確通過。
 *
 * v35 修正（2026-08-30）：修復兩處統計/管理功能的資料正確性問題（AI 協助稽核發現，皆純
 * 前端修法，未異動 rule.txt）：
 * ①loadWorkTypeStats() 的 company fallback 原本是 `j.company ||
 * studentMap[...]?.company || ''`（fallback 到空字串），跟同檔案 loadLocationStats()
 * （fallback 到 '未填寫'）／loadSalaryStats()（透過 getJournalCompany()／
 * normalizeCompanyName() 同樣 fallback 到 '未填寫'）不一致。連鎖效應：
 * `journals.map(j => j.company).filter(Boolean)` 建立公司篩選清單前會把空字串濾掉，
 * 導致「未填寫」這個選項永遠不會出現在「工作類型」頁籤的公司篩選清單裡；
 * renderWorkTypeStats() 的 isCompanySelected() 雖然會把空字串正規化成 '未填寫' 去查
 * selectedCompanies 這個 Set，但 Set 裡從未有過這個 key，比對必然失敗——公司尚未填寫
 * （月記自己沒填、名冊也沒填）的學生，其工作類型紀錄從「統計總覽→工作類型」的圖表/筆數/
 * 學生名單裡完全消失（不是顯示成「未填寫」分類，是整筆連同 entries 一起被跳過），但同一批
 * 資料在「地點統計」／「薪資統計」會正常顯示在「未填寫」分類下，兩邊筆數對不起來。修法：
 * fallback 改成跟 loadLocationStats() 一致的 '未填寫'。
 * ②confirmTeacherBatchDelete()（批次刪除確認視窗）的「受影響學生清單」原本用裸座號
 * j.seatNo 當 key 去重——「月記總覽」未套用日期篩選時天生橫跨所有學期（跟
 * renderSalaryStatsFromCache() 等處同一種情境），若批次刪除的勾選範圍剛好包含兩個不同
 * 學期、座號重複的學生，裸座號會把後面那位的姓名蓋掉、算出的人數也少算一人，讓確認視窗
 * 顯示的「👥 學生：」清單與人數不準確。**只影響刪除前的確認文字，不影響實際刪除範圍**
 * ——executeTeacherBatchDelete() 本來就逐筆用 ownerUid+seatNo+semester+month 精確定位，
 * 不經過這裡的 studentSet。修法：改用「學期＋座號」複合 key 去重，比照
 * renderSalaryStatsFromCache() 等處既有標準。student_test.js 本輪未異動（兩處問題都只
 * 存在於 teacher.html）。
 *   T-SEC-63  靜態比對 loadWorkTypeStats()（濾掉註解行）確認 company fallback 字面值為
 *             '未填寫'、不是舊版的 ''；並真的呼叫 populateCompanyFilter()／
 *             getSelectedCompanies()／renderWorkTypeStats() 三個真正部署的函式（不是重寫
 *             簡化版邏輯），用 company='未填寫' 的合成月記重現「公司清單建立→畫面勾選→
 *             讀回選取狀態→套用篩選→統計」完整鏈路，驗證這類月記的工作類型不再被公司篩選
 *             靜默排除。loadWorkTypeStats() 本身因為內部直接呼叫真正的 Firestore
 *             collectionGroup/getDocs，無法像上述真執行部分一樣單純注入合成資料（同
 *             T-SEC-62 對 exportAllStatsExcel() 的既有處理方式）。
 *   T-SEC-64  真的呼叫 confirmTeacherBatchDelete()：暫時在 #t-journals-list 注入兩個座號
 *             同為01、分屬不同學期（114-2／115-1）的合成 checkbox（data-seat／data-sem／
 *             data-month／data-uid／data-name 比照既有 t-journal-select-cb 屬性格式），
 *             驗證確認視窗「👥 學生：」內容同時列出兩位學生的姓名，不會被裸座號去重誤合併
 *             成一人；測試結束後移除注入的 checkbox、還原 #t-batch-delete-confirm-btn 的
 *             onclick、關閉彈出的確認 modal，避免影響後續測試。**環境依賴防禦**（使用者
 *             review 時指出）：斷言（尤其「共 2 筆」）隱含假設執行當下 #t-journals-list
 *             裡沒有其他已勾選的 checkbox——目前全檔只有這一處操作 .t-journal-select-cb，
 *             理論上安全，但這是共用 DOM，未來若有別的測試也勾選這個列表卻忘記還原，會讓
 *             這裡的計數失準。改成執行前先記錄並暫時取消任何既有已勾選項、結束後逐一還原，
 *             不再依賴「當下沒有其他勾選」這個外部假設。
 *
 * v34 修正（2026-08-29）：修復「統計總覽」跨學期座號合併問題——座號每學期重新分配，
 * 「薪資統計」／「工作類型」兩個分頁預設不選日期（畫面兩個日期欄位留空）時，查詢的
 * 是橫跨所有學期的完整 collectionGroup 結果，但下列 3 處原本用裸座號當合併／去重 key，
 * 若同一座號在不同學期被分給不同學生，會把兩人的資料誤合併成一筆（且其中一人的資料
 * 從畫面/Excel上完全消失）：
 * ①renderSalaryStatsFromCache() 的 studentMap（「學生薪資總覽」表格＋其下游
 *   renderSalaryFocus()／renderSalaryAlerts() 的「最高/最低薪資」卡片與「低於平均/高於
 *   平均」清單，這兩個下游函式都是直接吃這裡組出來的 studentList，沒有各自獨立的合併
 *   邏輯）與 companyMap.studentSet（「各公司薪資」表格「學生數」欄位）。
 * ②renderWorkTypeStats() 的 typeMap[type].students／studentList（「工作類型」橫條圖
 *   「X人」計數與點擊展開的學生名單）。
 * ③exportAllStatsExcel() 的 stuSalaryRows（Excel「學生薪資總覽」工作表，篩選條件原本
 *   完全沒比對 semester）與 companyAggMap.studentSet（同一份 Excel「各公司薪資」工作表
 *   「學生數」欄位）。
 * 皆改用「學期＋座號」複合 key，比照這幾個函式裡其他早就已經這樣修過的既有寫法（例如
 * exportAllStatsExcel() 的 studentMap／journalMap／submitAoA／locationRows）統一標準。
 * 地點統計（loadLocationStats()）稽核後確認不受影響——它從不依座號聚合，只算縣市/距離
 * 次數；唯一逐筆列出學生的 renderLocationDetailTable() 是每筆工作記錄各自一行，不合併。
 * 薪資缺漏／薪資單尚未上傳清單（computeSalaryMissingGroups()）依「西元年＋月」分組，
 * 同一組內不可能有兩個不同學期的人共用同一座號，也不受影響。
 *
 * 修好合併問題後，同一份清單/表格可能出現「座號相同、姓名不同」的兩列（正確資料，但
 * 座號欄位本身沒有學期資訊，容易讓人誤以為是重複資料）——新增共用函式
 * computeCollidingSeatNos()／seatDisplayWithSemester()，只在「這批資料裡同一座號真的
 * 對應到兩個以上不同學期」時，才在座號後面加註精簡學期代碼（例如「01（115-1）」）；
 * 沒有撞號的座號（絕大多數的單一學期查詢情境）完全不受影響，顯示格式跟修這個問題以前
 * 一模一樣。①②③三處各自用自己那份查詢範圍內的資料獨立判斷撞號，不共用同一份結果。
 *   T-SEC-59  真的呼叫 renderSalaryStatsFromCache()：暫時覆寫其下游會呼叫的
 *             renderSalaryFocus()／renderSalaryAlerts()／renderSalaryLineChart()／
 *             renderSalaryBarChart()／switchSalaryDetailTab() 為 no-op（隔離掉這次不
 *             需要驗證的下游 DOM 需求，做法比照 T-SEC-57），餵入座號01橫跨兩個學期
 *             （分屬不同學生、同公司）＋座號02對照組（無撞號）的合成資料，驗證：學生數
 *             正確算成3人（不是誤合併成2人）、兩筆撞號列座號都正確加註學期、對照組
 *             座號02維持裸座號、公司學生數複合key去重正確。
 *   T-SEC-60  真的呼叫 renderWorkTypeStats()，驗證 typeMap 的 students.size／
 *             studentList（含點擊展開用的 seatDisplay 欄位）在座號撞號情境下正確，且
 *             無撞號座號維持裸座號。
 *   T-SEC-61  computeCollidingSeatNos()／seatDisplayWithSemester() 兩個共用函式本身的
 *             純函式測試（不需要 DOM）。
 *   T-SEC-62  exportAllStatsExcel() 因為內部直接呼叫真正的 Firestore
 *             collectionGroup/getDocs，無法像①②一樣單純注入合成資料呼叫，改用
 *             codeOnly() 過濾註解後對原始碼字串做靜態比對（比照 T-SEC-53 對
 *             saveAllDeadlines() 的既有做法）：確認 stuSalaryRows 的篩選條件包含
 *             semester 比對、companyAggMap 的 studentSet.add() 用複合 key、座號欄位
 *             改呼叫 seatDisplayWithSemester()。
 *
 * v34 首次本機 Step2_RunTests.bat 實測（2026-08-29 下午6:25:38）：84/85 通過，唯一失敗
 * 是 T-SEC-59（誤報「有薪資記錄學生」顯示0人）。查證後確認是**測試本身的隔離缺口**，
 * 不是 renderSalaryStatsFromCache() 邏輯壞掉（同一輪 T-SEC-60/61/62 皆通過，複合 key
 * 合併/撞號偵測邏輯本身正確）：renderSalaryStatsFromCache() 內部會自己呼叫
 * getSelectedCompanies()（讀真正頁面上的 .company-cb 核取方塊），測試帳號在這之前的
 * 頁面操作已經讓畫面載入過真實公司資料，這些核取方塊代表的是真正報名的公司名稱，不
 * 包含合成測試資料用的「A公司」／「B公司」，導致兩筆合成月記全部被篩掉。
 * renderWorkTypeStats() 沒有這個問題，因為它把 selectedCompanies 當一般參數直接傳入
 * （呼叫端直接傳 null），有從外部注入的管道；renderSalaryStatsFromCache() 完全沒有，
 * 只能比照已經在覆寫的 5 個下游渲染函式，一併暫時覆寫 getSelectedCompanies() 為固定
 * 回傳 null，呼叫結束後立即還原。修正前已用 Node vm 模組（非一般 CommonJS eval，避免
 * Node 模組包裝造成的函式作用域誤判，確保跟瀏覽器裡真正的全域腳本作用域行為一致）
 * 個別重現「不覆寫時真的會誤判成 0 人」與「覆寫後正確顯示 3 人」兩種情境，才落地這個
 * 修正，不是憑臆測直接改。測項數量不變（仍是 T-SEC-59～62 四條新增測試），故版本號
 * 沿用 v34、不獨立升版——這一版本身還沒有拿到過「全部通過」的實測結果，屬於同一輪
 * 修正的一部分。
 *
 * v33 修正（2026-08-26）：修復三項稽核發現的問題（皆純前端修法，未異動 rule.txt）：
 * ①resolveImgSrc()——entries[].photos／salaryPhotos 是學生自己月記文件的一部分，
 * rule.txt 只驗證陣列長度／型別，沒有逐元素驗證網址格式，技術使用者可繞過正常上傳流程
 * 直接呼叫 Firestore API 塞入任意外部網址；這個網址之後會在老師審閱畫面被當成
 * <img src> 自動載入，或在 PDF 匯出時被 imageToDataUrl() 真的用 fetch() 抓下來——任何
 * 日後打開這份月記審閱、或匯出PDF的老師，瀏覽器都會對外發出請求（IP/瀏覽器資訊外洩
 * 風險），是會波及第三人（老師）的問題，不只是攻擊者自己的資料被錯誤處理。修法：改成
 * 網域白名單，只允許 CLOUDINARY_CLOUD_NAME 對應的 Cloudinary 帳號，其餘 http(s) 網址
 * 一律回傳空字串（student_test.js v36 同步修正姊妹檔 student.html 的同名獨立函式）。
 * ②loadStudentsTable() 大頭照 onclick——全站唯一一處手動用單引號包字串、只靠
 * escapeHtml() 而非 jsArg() 的 onclick 組裝方式；escapeHtml() 把 ' 轉成 &#39;，但瀏覽器
 * 解析 HTML 屬性時會先解碼回真正的單引號才當成 JS 程式碼，姓名或大頭照網址剛好含一個
 * 單引號就會提早結束字串、讓後面內容變成可執行語法（同時也是真實功能性 bug：姓名含
 * 撇號時這顆按鈕會直接壞掉）。已改用當場就有算好的 safeNameArg，photoUrl 也包一層
 * jsArg()。③三處指向 Cloudinary/Firebase 主控台的 target="_blank" 連結補上
 * rel="noopener"（皆為寫死網址、非使用者資料，可利用性趨近零，純粹零成本順手修正）。
 *   T-SEC-56  同 S-SEC-50，這裡驗證的是 teacher.html 獨立一份的同邏輯 resolveImgSrc()。
 *   T-SEC-57  真的呼叫 loadStudentsTable()：暫時覆寫其依賴的三個 Firestore 函式
 *             （initStudentTermControls／getRosterForSelectedTerm／
 *             updateStudentTermStatus）注入合成名冊資料（一筆正常、一筆姓名與網址皆含
 *             單引號），讓真正的 roster.map() 渲染邏輯寫入真實 DOM，再對渲染出來的
 *             <img> 觸發真實 click 事件，驗證 openPhotoModal() 收到正確、未被截斷的
 *             參數。是真執行（會真的重現修復前「含單引號那列點擊時拋出
 *             SyntaxError、openPhotoModal() 完全不會被呼叫」的失敗模式），不是讀
 *             loadStudentsTable.toString() 做字面比對。
 *   T-SEC-58  實際查詢 DOM，確認三個指向 Cloudinary/Firebase 主控台的
 *             target="_blank" 連結皆有 rel="noopener"。
 *
 * v32 修正（2026-08-21）：修復「少數學生薪資單／工作照片存檔後變成整張黑色」問題（見
 * 修復報告_薪資單與工作照片壓縮後變黑圖問題_2026-08-21.md）。該報告與姊妹檔
 * student_test.js 的 v34（S-SEC-47／S-SEC-48）原本只涵蓋 student.html 的
 * handlePhotoUpload()／compressSalaryPhoto()；稽核發現 teacher.html 有自己另一份同名
 * 但完全獨立的 compressImageFile(file, maxDim=800)（用於 handleStudentPhotoSelect()
 * 單筆上傳學生大頭照、batchImportPhotos() 依檔名批次匯入大頭照），走的是同一套
 * <img>.onload→drawImage()→canvas 輸出流程，具備完全相同的根本原因（<canvas> 預設全
 * 透明、drawImage() 在部分行動裝置記憶體不足時靜默失敗不丟錯誤、JPEG 不支援透明會把
 * 全透明像素強制合成純黑），未在原報告範圍內被一併修復，此次一併補上。修法同樣是①優先
 * 用 createImageBitmap()（解碼失敗才退回 <img>）②壓縮完成後用 isLikelyBlankCanvas()
 * 偵測疑似全黑輸出。**刻意跟 student.html 不同的設計**：這裡輸出的 Blob 直接上傳
 * Cloudinary（不像 student.html 的 salaryPhotos 陣列要內嵌進 Firestore、受
 * SALARY_PHOTO_TOTAL_LIMIT=650,000 字元總量上限限制），偵測到疑似黑圖時不 reject，
 * 沿用這個函式原本就有的「處理失敗就退回原始檔案」既有哲學，讓上傳照常成功、只是省了
 * 一次壓縮，保證不會上傳黑圖，也不會讓 batchImportPhotos() 一次匯入數十位學生時因為
 * 單一裝置端 canvas 問題就多出不必要的失敗紀錄。純前端修法，未新增/修改任何 Firestore
 * 欄位或 rule.txt。
 *   T-SEC-54  靜態驗證 compressImageFile()／isLikelyBlankCanvas() 存在、確實用了
 *             createImageBitmap() 與 isLikelyBlankCanvas()，handleStudentPhotoSelect()／
 *             batchImportPhotos() 兩處呼叫端都真的呼叫共用函式（防止未來重構被誤還原成
 *             各自內嵌的舊壓縮邏輯），並驗證疑似黑圖時是「退回原始檔案」而非 reject
 *             （刻意跟 student.html 不同的設計，見上方說明）。
 *   T-SEC-55  真的在瀏覽器建立 <canvas>，實際呼叫 isLikelyBlankCanvas() 驗證四種情境
 *             （全透明／純黑／正常顏色／邊界深灰色），是真執行不是字串比對，直接驗證
 *             這次修復的核心防線本身可靠，寫法比照 student_test.js 的 S-SEC-48。
 *
 * v31 新增（2026-08-19）：對應「截止日期設定覆蓋問題」修復（saveAllDeadlines()，見
 * 修復報告_截止日期設定覆蓋問題_2026-08-19.md）。稽核發現該函式原本沒有 merge:true，只要
 * 這次沒帶到某個欄位（例如只改日期沒重填最少篇數）就會整份覆蓋，把該月既有 minEntries
 * 悄悄清空回預設值1；反過來只填最少篇數不填日期的月份又會被 `!openRaw && !closeRaw` 整月
 * 靜默跳過，篇數修改完全沒存進去卻顯示存檔成功。使用者已用 Firebase Console + 網頁手動
 * 實測全部6個驗證步驟（含既有 minEntries 保留、只改篇數安全merge、從未設定過期限的月份
 * 明確提示而非靜默略過、正常情境迴歸、全空白迴歸、連動顯示邏輯）確認修復生效，本輪新增
 * 對應的靜態分析回歸測試：
 *   T-SEC-53  saveAllDeadlines() 直接讀函式本體，驗證 setDoc() 帶 { merge: true }、有讀取
 *             既有 deadlines 集合、有 skippedNoDateMonths 追蹤變數、只在既有資料同時具備
 *             openDate 與 closeDate 時才允許只 merge 寫入 minEntries、對「無法單獨儲存」
 *             情境有明確 toast 提示文字，並確認原本「完全沒填任何東西的月份整月跳過」的
 *             `!openRaw && !closeRaw` 判斷式仍然存在（regression check，避免連帶被改掉）。
 *
 * v30 新增（2026-08-17）：對應「entriesFirstCompleteAt」——修正 entriesCompleteAt 的一個
 * 邊界案例（學生先在期限內達標，之後某次編輯刪除一則工作摘要導致篇數掉回未達標，再補寫回
 * 篇數達標時被誤判成「這次才剛好跨過門檻」，讓誠實達標過的學生被誤判遲交，源自使用者提問
 * 後發現，完整背景見 AI_CONTEXT_歷程.md）。student.html 新增獨立欄位 entriesFirstCompleteAt
 * （歷史最早達標時間，一旦有值不可逆保留，見姊妹檔 student_test.js 的 S-SEC-44／45）：
 *   T-SEC-52  isJournalLate() 直接呼叫函式本體帶合成資料，驗證三層 fallback
 *             entriesFirstCompleteAt || entriesCompleteAt || submittedAt 優先序正確，
 *             並重現使用者回報的核心 bug 情境本身（entriesFirstCompleteAt=7月準時，
 *             entriesCompleteAt=8月／舊版計算邏輯在該情境下會算出的錯誤值）確認已修正，
 *             同時重新確認 isJournalComplete()／statusSymbolForJournal() 呼叫順序這次
 *             沒有被牽動，寫法比照 T-SEC-47
 *
 * v29 新增（2026-08-11）：對應「薪資缺漏」新增依月份分組＋複製功能，分兩輪完成：
 *
 * 【第一輪】新增共用函式 computeSalaryMissingGroups()（依真正的西元年月分組，避免查詢
 * 區間橫跨學年時同一個月份數字被誤合併）、renderSalaryMissingGroupedHtml()（畫面清單，
 * 月份標題列＋加粗分隔線）、copySalaryMissingList()（比照 copyOverdueList()，只複製座號、
 * 依複製範圍下拉選單篩選單一月份或全部）；「薪資缺漏」box 拆成獨立整行卡片（.salary-alert-box
 * .full-width，grid-column:1/-1），標題列加上複製範圍下拉選單＋複製按鈕。
 *
 * 【第二輪】使用者確認後追加三項調整：①`.salary-alert-grid` 改成固定 `repeat(3,
 * minmax(0,1fr))`，讓另外3個清單（低於平均20%／公司內部落差／高於平均30%）永遠等寬平分
 * （原本 `repeat(auto-fit, minmax(250px,1fr))` 在容器寬度不是250px整數倍時三欄寬度會
 * 不一致），手機版（≤768px）加對應覆寫改回單欄；②「薪資缺漏」從 boxes 陣列最後面搬到
 * 最前面（畫面上獨立整行、排最上層），下層依左至右改為公司內部落差／低於平均20%／
 * 高於平均30%；③`computeSalaryMissingGroups()` 排序方向從「舊到新」改成「新到舊」——
 * 跟「已逾期未達標」（依月份由小到大）刻意不同：那邊是「越早逾期越該優先處理」，這裡是
 * 「老師通常最關心最近一次的繳交狀況」，複製範圍下拉選單與複製文字的月份區塊順序皆共用
 * 同一份已排序資料，不需要另外處理。CSS 變動（①）純屬視覺呈現，本輪未新增對應測試，
 * 列為已知缺口（比照 2026-08-06 面板改版當時的既有處理方式）；②③則直接反映在下面兩條
 * 新測試裡。
 *
 * 新增：
 *   T-SEC-50  computeSalaryMissingGroups()／renderSalaryMissingGroupedHtml() 直接呼叫
 *             函式本體帶合成資料驗證：不同學年同一個月份數字不會被誤合併成同一組、依
 *             「新到舊」排序（含核心目標情境：同一年內月份較大的排較前面、1月跨年與
 *             第2學期隔年的換算公式套用正確）、組內依座號排序；renderSalaryMissingGroupedHtml()
 *             輸出含月份標題列與分組容器 class（供加粗分隔線樣式使用）、每筆項目只顯示
 *             公司名稱不重複月份文字；renderSalaryAlerts() 已改呼叫這兩個共用函式、把
 *             分組結果存進 window._salaryMissingGroups、full-width class 與複製按鈕皆
 *             存在、且「薪資缺漏」在 boxes 陣列裡排最前面。
 *   T-SEC-51  copySalaryMissingList() 直接呼叫函式本體（暫時注入一個獨立的
 *             #salary-missing-copy-scope select，測試結束後移除，不依賴「薪資統計」
 *             頁籤真的跑過查詢），驗證複製文字只有座號不含姓名、依 window._salaryMissingGroups
 *             既有順序輸出月份區塊（不自己另外排序）、複製範圍下拉選單可篩選單一月份。
 *
 * 【T-SEC-43 同步修正（regression fix，不是新發現的問題）】：T-SEC-43 原本檢查
 * `renderSalaryAlerts.toString()` 裡有沒有 `const company = getJournalCompany(j,
 * stuCompanyMap)` 這行呼叫——這是「薪資缺漏」清單當初（重構前）寫在 renderSalaryAlerts()
 * 內部的 missingItems() 區域函式裡的邏輯。第一輪重構把這段邏輯搬進新的頂層函式
 * computeSalaryMissingGroups() 後，renderSalaryAlerts() 字串裡已經找不到這行，導致
 * T-SEC-43 在正式環境真的跑出失敗（2026-08-11 test-report.txt：老師端 71/72，唯一
 * 失敗項正是 T-SEC-43）——**這不是 getJournalCompany()／薪資缺漏歸屬邏輯本身壞掉**，
 * 是函式搬家後測試檢查的目標沒有跟著搬，跟 T-SEC-43 自己 v25 那次「stuCompanyMap key
 * 格式改變、fixture 沒跟上」是同一類「修改共用函式時要盤點有哪些測試直接讀它原始碼」的
 * 教訓（陷阱24／25）。修法：檢查目標改成 `computeSalaryMissingGroups.toString()`，其餘
 * 斷言（journalWins／rosterFallback／bothMissingFallback／salaryUsesSharedFn／
 * salaryNoDuplicateLogic）完全不受影響，`getJournalCompany()` 邏輯本身從頭到尾正確
 * 無誤。
 *
 * v28 新增（2026-08-08）：對應「刪除操作二次確認」——deleteStudent()／單筆刪月記／批次刪
 * 月記共 5 處「無法復原」的刪除流程，新增輸入姓名或固定格式字串才能刪除的第二層確認，
 * 源自使用者指出這批操作完全沒有任何復原機制（真刪除，無回收站）。student.html 兩處
 * （單筆刪月記、批次刪歷史月記）由本文件姊妹檔 student_test.js 的 S-SEC-43 涵蓋；本檔
 * 新增：
 *   T-SEC-49  deleteStudent() 從 confirm() 改成單一 prompt()（警告文字＋姓名輸入要求
 *             合併在同一段），驗證確實要求輸入完全等於該生姓名才會繼續、且舊版 confirm()
 *             寫法真的不在了（regression check）；confirmDeleteJournal()（單筆刪月記）
 *             改用 requiredText = studentName（呼叫端本來就有帶目標學生姓名，直接用
 *             參數即可，跟 student.html 那份改用 currentUser?.name 的理由不同——見
 *             S-SEC-43 header 說明）；confirmTeacherBatchDelete()（批次刪月記，可能
 *             橫跨多位學生）改用 requiredText = `DELETE ${journals.length}`（不用姓名，
 *             因為批次可能沒有單一對象）。三者皆驗證「按下確認鍵時才檢查、不符合就不
 *             執行刪除」的順序關係，並確認對應 Modal 的輸入框／提示文字 DOM 元素存在。
 *
 * v27 新增（2026-08-05）：對應學生端薪資單由單張 salaryPhoto 改為 salaryPhotos 陣列：
 *   T-SEC-48  新舊資料格式皆可讀取，localStorage 快取會移除兩種 Base64 欄位而保留照片
 *             張數，老師按需載入、月記卡片與 PDF 匯出皆會顯示所有薪資單。
 *
 * v26 新增（2026-07-25）：對應 2026-07-24「遲交」判斷修正（isJournalLate() 改用
 * entriesCompleteAt || submittedAt，取代直接用 submittedAt）補上自動化測試——當時
 * AI_CONTEXT.md 明確記載「本輪未新增自動化測試，列為已知缺口」。isJournalLate() 本身
 * 已經是乾淨的獨立函式，不需要像 student.html 那樣先重構才能測：
 *   T-SEC-47  isJournalLate() 直接呼叫函式本體帶合成資料，驗證 entriesCompleteAt 優先於
 *             submittedAt（含核心目標情境「entriesCompleteAt遲交、submittedAt若被誤讀
 *             會判準時」）、entriesCompleteAt 為 null／欄位不存在兩種情況皆正確退回用
 *             submittedAt；並用 statusSymbolForJournal() 端對端驗證目標情境本身（篇數
 *             達標、submittedAt準時、entriesCompleteAt遲交 → 應顯示▲）；另外兩項回歸
 *             確認 isJournalComplete()／statusSymbolForJournal() 沒有被這次修改牽動
 *             （isJournalComplete() 完全不提 entriesCompleteAt，statusSymbolForJournal()
 *             仍然是先擋 isJournalComplete() 才判斷 isJournalLate()，順序沒有被調換）
 *
 * v25（2026-07-23，同一輪對話延伸）：
 * ①T-SEC-45 補齊第四處——`loadSalaryStats()` 自己的
 * `stuCompanyMap`／`stuInfoMap` 先前不在範圍內（原本使用者只點名 loadLocationStats()／
 * loadWorkTypeStats()／fetchJournalsFromServer() 三處），這次確認一併補上，`getJournalCompany()`
 * 讀取時同步改用學期＋座號 key。
 * ②連帶修正 T-SEC-43 本身的測試固定資料（fixture）：`getJournalCompany()` 改成讀取
 * `stuCompanyMap[\`${j.semester}-${j.seatNo}\`]`（複合 key）後，T-SEC-43 原本 mock 的
 * `stuCompanyMap = { '12': ... }`（裸座號）與月記物件（沒有 `semester` 欄位）就對不上
 * 新的 key 格式，導致「備援情境」那個斷言（月記完全沒有 company 時應退回名冊值）在
 * GitHub Actions 上真的跑出失敗（真實 Playwright 執行結果：老師端 68/69，唯一失敗項
 * 正是 T-SEC-43 這條）。**這不是 `getJournalCompany()` 本身的邏輯錯誤**——production
 * 環境的月記文件一定有 `semester` 欄位，只有這條測試自己手刻的 mock 資料沒補上，是
 * 測試固定資料沒跟著新的 key 格式同步更新（跟本專案先前「新增 seatNo 必填驗證後測試
 * 固定資料未同步補欄位」是同一類問題）。修法：`stuCompanyMap` 改成
 * `{ '115-1-12': ... }`，三個 mock 月記物件都補上 `semester: '115-1'`。已用實際
 * `normalizeCompanyName()`／`getJournalCompany()` 邏輯在 Node 裡重新跑過這三個斷言，
 * 確認修正後全數為 true。測試數量不變（仍是「新增4條、修正1條」，T-SEC-45 是延伸範圍
 * 不是新測試，T-SEC-43 是修正既有測試的固定資料不是新增）。
 *
 * v24 新增／修正（2026-07-23）：對應同一輪對話發現並修正的「換公司後薪資統計/公司篩選清單
 * 出現學生消失／舊公司殘留」問題（起因：徐偉哲12號從沙鹿冷氣換到金華節能空調後，7月薪資
 * 記錄從「統計總覽→薪資統計」消失，但 Excel 匯出跟 Firebase 實際文件都正常）。新增 4 條、
 * 修正 1 條既有測試：
 *   T-SEC-43  getJournalCompany() 改為月記優先於名冊備援（直接呼叫函式驗證，含
 *             loadSalaryStats()／renderSalaryAlerts() 皆已改呼叫共用函式，不再各自
 *             重複維護一份「名冊優先」判斷）——這是根本修正，其餘測試都是圍繞這個修法
 *             的周邊一致性檢查
 *   T-SEC-44  地點／薪資／工作類型三個統計頁籤的公司篩選清單，都改成從「目前日期範圍內
 *             的月記」自己的 company 建立，不再讀取整個 /students 集合；loadWorkTypeStats()
 *             補上跟另外兩個統計一致的 populateCompanyFilter() 呼叫，不再讓篩選清單完全
 *             依賴「地點統計／薪資統計哪一個先跑完」這個競態
 *   T-SEC-45  loadLocationStats()／loadWorkTypeStats()／fetchJournalsFromServer()／
 *             loadSalaryStats() 的名冊備援 studentMap／stuCompanyMap／stuInfoMap 皆改用
 *             「學期＋座號」當 key（比照 exportAllStatsExcel() 既有寫法），不再用裸座號
 *             合併整個 /students 集合（loadSalaryStats() 這第4處是 v25 才補齊，見上方）
 *   T-SEC-46  exportAllStatsExcel() 五處公司欄位（locationRows／salaryRows／薪資缺漏／
 *             各公司薪資分組／各公司工作類型分組）統一改為月記優先，跟「統計總覽」三頁籤
 *             的邏輯一致
 *   T-SEC-40  修正既有測試本身「時好時壞」的第二次競態條件（2026-07-18 第一次修法本身
 *             不夠可靠）：原本靠等待全站共用的 #loading-overlay 重新隱藏來判斷
 *             loadTeacherDashboard() 是否跑完，但這個元素全檔至少 52 處呼叫，任何無關的
 *             背景動作都可能讓這個快照式檢查提早通過，完全沒等到「這次」的背景載入真正
 *             結束。改成先清空 window._missingWithCount，再直接等待它變回真正的陣列——
 *             因為全檔只有 loadTeacherDashboard() 內部那一行會寫入它，不會被其他函式的
 *             loading 遮罩開關或「巧合殘留的舊值」誤觸發。測試數量不變（修正既有測試，
 *             非新增）。
 *
 * v23 新增（2026-07-17）：對應 teacher.html／student.html 新增「每月最少應繳篇數
 * （minEntries）」概念後，補齊的一批回歸測試——背景是使用者實測發現「統計總覽→繳交狀況」
 * 頁籤與 Excel 匯出只看「月記文件存不存在」，跟老師主頁（2026-07-16 起已改用篇數判斷）標準
 * 不一致（同一位學生同一個月，主頁顯示未繳、統計總覽卻顯示✓已繳），連帶又發現主頁自己內部
 * 「本月已繳」統計卡片跟「本月已繳名單」面板兩者標準也不一致。這批測試盡量直接呼叫真正的
 * 函式本體帶入合成資料驗證行為，而非只做原始碼字串比對（可以做到的地方就不只做靜態分析）：
 *   T-SEC-36  resolveMinEntries()／isJournalComplete() 篇數判斷邏輯正確（直接呼叫函式驗證）
 *   T-SEC-37  statusSymbolForJournal() 篇數不足回傳新符號△，不再跟已達標的✓混淆
 *   T-SEC-38  loadSubmitStats()／exportAllStatsExcel() 皆改用 isJournalComplete() 判斷已繳，
 *             避免其中一處日後被單獨改動又跟另一處或主頁脫鉤
 *   T-SEC-39  「截止日期設定」快速套用新增「最少應繳篇數」子區塊 C，
 *             applyBatchMinEntries() 邏輯正確（含避免覆蓋已填日期、避免存檔時被略過的陷阱）
 *   T-SEC-40  copyMissingList() 複製到剪貼簿的文字不含姓名，只留座號＋篇數註記
 *             （直接餵入合成資料呼叫真正的函式、攔截 clipboard 寫入驗證，而非只看原始碼）
 *   T-SEC-41  window._statLists.submitted（本月已繳名單面板）改用 completeSeats 篩選，
 *             避免跟「本月已繳」統計卡片矛盾（同一頁面「已繳0人」但「已繳名單」列出好幾人）
 *
 * v22 修正（2026-07-14，同日 v21 上線後立即發現的測試本身缺陷，非新增測試，數量不變）：
 *   T-SEC-34  修正假失敗：getRedirectIdx 原本用裸字串 fnStr.indexOf('getRedirectResult(')
 *             尋找呼叫位置，命中的其實是函式最上面解釋性註解裡提到這個名字的地方，遠早於
 *             真正的呼叫語句（await getRedirectResult(auth)），導致 orderOK 誤判為 false。
 *             這是 S-SEC-08／T-SEC-30／S-SEC-29 已經記錄過好幾次的同一種陷阱（regex／
 *             字串搜尋命中函式內部解釋性註解）第一次在 T-SEC-34 上重演——teacher.html
 *             的程式碼本身完全正確，是測試比對方式不夠精確。修法：改用
 *             fnStr.search(/await\s+getRedirectResult\s*\(\s*auth\s*\)/) 錨定實際呼叫語法。
 *   T-SEC-35  補強 noOldStandaloneBranch 這條負向檢查：原本直接對整段函式字串（含註解）
 *             做鄰近字元搜尋，目前是僥倖通過（isStandaloneApp() 附近的中文說明剛好沒有
 *             直接寫出 signInWithRedirect／startTeacherRedirectLogin 這兩個字面詞，但講的
 *             內容正是這件事本身，未來改註解措辭很容易不小心撞在一起）。修法：先過濾掉
 *             「整行都是註解」的行，只在剩餘程式碼行上做鄰近搜尋，避免未來注釋內容變化
 *             導致正確程式碼被誤判為退化。
 *
 * v21 新增（2026-07-14）：
 *   T-17／T-17B  _loginHandling 互斥旗標（對稱 student_test.js 既有的 S-17／S-17B）。
 *             背景：AI_CONTEXT.md 記載 student.html 於 2026-06-16 修過「handleRedirectResult()
 *             與 onAuthStateChanged callback 同時對 Firestore 發查詢、互相干擾，導致第一次
 *             登入必定失敗、刷新才能成功」這個競態，但這個旗標從頭到尾只在 student.html
 *             出現過，teacher.html 完全沒有對應防護；2026-07-12 的登入改版（任何裝置 popup
 *             失敗就 fallback redirect）讓會真的走到 redirect 這條路的老師母體擴大，這個
 *             從未修過的競態在 teacher.html 上被放大。本輪已於 teacher.html 補上與
 *             student.html 完全對稱的修法，這裡新增對應回歸測試。
 *   T-SEC-33  isStoragePartitionedEnv() 已定義，且 googleTeacherLogin()／
 *             handleRedirectResult() 皆有呼叫做為 guard。背景：teacher.html 原本完全沒有
 *             這個函式，LINE 瀏覽器雖有頁面層級的擋法（隱藏 #login-card、顯示
 *             #line-warning），但 seapp.com 代理與 sessionStorage 不可用（無痕模式等）
 *             這兩種 storage-partitioned 情境完全沒有防護。
 *   T-SEC-34  handleRedirectResult() 有 pending flag 守門，未觸發過 redirect 時不會呼叫
 *             getRedirectResult()。背景：原本無條件呼叫，任何老師只要在 storage-partitioned
 *             環境打開 teacher.html，即使從未觸發過 redirect，也會在每次頁面載入時先噴一次
 *             "missing initial state" 例外，跳出誤導性的「APP 登入失敗」toast。
 *   T-SEC-35  googleTeacherLogin() 一律先試 signInWithPopup()，失敗（非使用者取消）時
 *             fallback 到 signInWithRedirect()。背景：2026-07-12 的登入改版（拿掉
 *             「standalone 一律先走 redirect」舊分支）完全沒有對應測試，這裡補上，跟
 *             student_test.js 新增的 S-SEC-34 對稱。
 *
 * v20 修正（2026-07-11）：
 *   T-SEC-24  改版。saveTeacherComment() 本身同日改版——oldComment 原本讀
 *             _currentCommentJournal.oldComment（Modal 開啟當下由
 *             _openCommentModalWithUid() 快取的舊評語值），改成送出前
 *             await getDoc(ref) 現查伺服器當下值（修正多裝置/多分頁快取過期，
 *             導致 commentChanged／isCommentUpdate 算錯的問題；跟 student.html
 *             saveStudentReply() 同日同款修法，同一類問題）。原本驗證的
 *             「_openCommentModalWithUid() 設定 oldComment 前有 seatNo/semester/
 *             month 三重身份比對」已隨對應程式碼一併移除（那段防護的對象——
 *             _currentCommentJournal.oldComment——已經沒有任何函式會讀取），
 *             測試改為驗證新的 getDoc 現查機制。
 *   T-SEC-32  新增。確認 _openCommentModalWithUid() 內原本專門保護
 *             _currentCommentJournal.oldComment 快取的兩處程式碼（.then() 三重
 *             身份比對＋.catch() 空字串保底）已經隨 T-SEC-24 的改版一併移除，
 *             不是只改了 saveTeacherComment() 卻留下一段沒有任何函式會讀取、
 *             卻長得像還在運作的死碼防護，避免誤導未來的維護者。
 *
 * v19 新增（2026-07-07）：
 *   T-SEC-30  saveTeacherComment() teacherCommentContentAt 只在評語內容真正改變時才寫入
 *             （2026-07-06 新增 Web Push 推播子系統時一併新增的欄位，供
 *             notify-service/send-push-notifications.js 的 checkComments() 判斷評語
 *             是否已推播過用；規則理應跟既有 teacherCommentUnread／teacherCommentUpdated
 *             同一個 commentChanged 條件區塊，但當時新增 teacherCommentContentAt 時
 *             沒有同步擴充 T-SEC-20／T-SEC-23 涵蓋這第三個欄位，這裡補上。與
 *             student_test.js 這邊已補的 S-SEC-29（studentReplyContentAt／
 *             replyChanged）對稱）。⚠️ 第一版判斷用固定 600 字元視窗（比照 T-SEC-23
 *             的 200/400 字元），但實際對照 teacher.html 跑過才發現
 *             teacherCommentUpdated 與 teacherCommentContentAt 之間夾了一段 644 字元的
 *             解釋性註解，600 字元視窗會誤判退化（測試本身錯，不是程式碼錯）；已改用
 *             「抓出 commentChanged ? { ... } : {}) 區塊本身的起訖括號」取代固定視窗，
 *             不受區塊內註解長度影響。
 *   T-SEC-31  initPushNotifications() 關鍵特徵（相對路徑註冊 fcm-sw.js、Firestore 寫入
 *             路徑對應 rule.txt 的 adminId==request.auth.uid、userAgent 截斷 200 字、
 *             fire-and-forget 不擋登入）。新增 T-SEC-30 當下這裡原本標注「沒看過
 *             teacher.html 實際內容，先不補、避免重蹈 S-SEC-22/23 照概念模型猜寫介面
 *             形狀的覆轍」；隨後取得 teacher.html 實際內容，逐項核對真正的原始碼後才
 *             補上，其中相對路徑那項檢查特別處理過「正規表達式誤命中解釋性註解文字」
 *             的陷阱——函式內部有一段註解本身就提到 '/fcm-sw.js'（用來解釋為何不能用
 *             絕對路徑），若用「檢查此字串不存在」的寫法會被註解文字本身誤判為失敗，
 *             改用「檢查 register('./fcm-sw.js' 這個實際呼叫點的字面模式是否存在」的
 *             正向比對，不受註解內容影響。
 *
 * v18 新增（2026-07-02）：
 *   T-SEC-29  loadRosterStudentsForSemesters() 根源防護 + submitAoA／stuSalaryRows／
 *             companyRows2／companyWorktypeRows／salaryAlertRows(低於平均20%／高於
 *             平均30%／公司內部落差)／salarySummaryRows 共 6 個工作表/欄位群組的
 *             Excel 公式注入防護（第四輪複查發現，根因與 T-SEC-26/27/28 相同，
 *             但這次是透過 studentMap 間接繼承，肉眼看下游程式碼完全看不出來）。
 *             （背景：T-SEC-26/27/28 三輪防護的判斷基礎都是「studentMap 資料來自
 *             老師端名冊，安全」，但 loadRosterStudentsForSemesters() 在某學期完全
 *             沒有存過名冊快照時，會直接從月記反推名冊：
 *             bySeat[seatNo] = normalizeRosterStudent({ name: j.studentName || '',
 *             company: j.company || '' }, sem)——這時候 studentMap 的 name/company
 *             本質上還是學生自己填的原始欄位，只是繞了一手，「來自名冊、安全」
 *             這個假設不成立。修法分兩層：①根源——loadRosterStudentsForSemesters()
 *             的 fallback 重建處直接對 name/company 套 sanitizeExcelCell()，讓所有
 *             透過 students/studentMap 取值的下游（含未來新增功能）自動繼承防護；
 *             ②個別輸出點——即使根源修了，仍在每個實際寫入 Excel 儲存格的地方
 *             各自補上 sanitizeExcelCell() 做第二層防禦。未修改 rule.txt，理由與
 *             前三輪一致。）
 *
 * v17 新增（2026-07-01 第三次，含後續補漏）：
 *   T-SEC-28  exportAllStatsExcel() 姓名/公司/日期/月份/學期/繳交時間/最後更新
 *             共14處 Excel 公式注入防護（收斂 T-SEC-26／T-SEC-27 之後第三輪複查發現）
 *             （外部稽核複查指出：T-SEC-26 只補了 address/mentor，T-SEC-27 只補了
 *             distance/type，但同一個函式裡至少還有下列同根因（rule.txt 對
 *             entries[]／月記頂層欄位皆無型別驗證）卻未處理的欄位：
 *             - locationRows：姓名（s.name || j.studentName fallback）、公司
 *               （s.company || j.company fallback，跟姓名同一種模式，第一輪複查
 *               漏補、第二次複查才補上）、日期（entries[].date）
 *             - salaryRows：姓名、公司（同上兩種 fallback）、月份（j.month）
 *             - salaryAlertRows「薪資缺漏」：姓名、公司（同上兩種 fallback）、說明
 *               （內嵌 j.semester + j.month，且 j.semester 直接在字串開頭、
 *               無任何前置字元或轉換處理，是目前所有實例裡風險最直接的一處）
 *             - journalListRows：姓名（同上 fallback，此陣列無「公司」欄位）、學期
 *               （(j.semester||'').replace('-1',...).replace('-2',...) 只替換兩個
 *               固定子字串，非預期格式的攻擊字串完全不會命中、原樣通過）、
 *               月份、繳交時間（j.submittedAt.slice(0,10)）、最後更新
 *               （j.updatedAt.slice(0,10)，.slice() 只截長度、不動起始字元）
 *             共 4 個陣列、14 個欄位實例，全數補上既有 sanitizeExcelCell()（老師評語／
 *             已審閱不在範圍內，來自老師端輸入，信任邊界不同，沿用既有判斷）。
 *             未修改 rule.txt——Firestore Rules 語言無法對變動長度陣列逐項驗證，
 *             即使對 semester/month 等頂層純量欄位補格式驗證，也會牽動 Layer 1/
 *             Layer 3 整套重跑，維持「在唯一會把字串當公式解讀的輸出端（Excel
 *             儲存格組成當下）防護」與前兩輪一致的做法。
 *             【已知遺漏，尚未處理】companyAggMap／companyRows2（工作表3「各公司薪資」，
 *             companyWs2）的分組 key 一樣是 (studentMap[...]?.company) || j.company || '未填寫'，
 *             同一根因，但這裡是先當 Map key 分組、再輸出成「公司名稱」欄位，且下游
 *             salaryStudentList.filter(s => s.company === r.公司名稱) 依賴這個值做相等比對，
 *             要修必須同時確認清洗後的比對邏輯不會跟著壞掉，複雜度跟前面 4 處不同，
 *             這輪先不動，留待下一輪決定是否處理。
 *
 * v16 新增（2026-07-01 第二次）：
 *   T-SEC-27  exportAllStatsExcel() distance/type 兩欄位 Excel 公式注入防護
 *             （補齊 T-SEC-26 未涵蓋範圍：外部稽核複查指出根本原因——rule.txt 對
 *             entries[] 陣列元素完全沒有型別/格式驗證（Firestore Rules 無法對
 *             變動長度陣列逐項驗證）——並未處理，entries[].distance／entries[].type
 *             兩欄位若透過直接 API 呼叫繞過 UI 前端限制仍可寫入任意字串。distance
 *             改用 Number() 強制轉型（語意上是數字欄位，比字串跳脫更根本，寫入
 *             Excel 時型別必為 number 或空字串）；type 套用既有 sanitizeExcelCell()
 *             （會變成 companyWorktypeRows 的欄位標題，語意是文字）。修正過程中
 *             發現並修正一個真實迴歸——直接對 e.distance 做 Number() 轉型會讓
 *             Number(null)===0 且 Number.isFinite(0)===true，把「未填距離」的合法
 *             null 值誤顯示成「距離0km」；T-SEC-27 第三項特徵專門驗證此迴歸防護
 *             （轉型前是否先明確排除 null/undefined/空字串）仍然存在。）
 *
 * v15 新增（2026-06-30）：
 *   T-SEC-26  exportAllStatsExcel() Excel 公式注入防護（sanitizeExcelCell()）
 *             （新發現：locationWs「工作地址」(entries[].address) 與 salaryWs
 *             「師傅/學長姐」(j.mentor) 兩個欄位皆為學生在 student.html 自由輸入文字，
 *             原本直接塞進 XLSX.utils.json_to_sheet() 產生的儲存格，字串若以
 *             =／+／-／@ 開頭，部分 Excel（尤其舊版、或資料被轉存 CSV 後再開啟）
 *             有機率被當成公式執行（OWASP CSV/Excel Formula Injection）。比照
 *             calcDistance() escapeHtml() 防禦性加固的同等標準，新增
 *             sanitizeExcelCell()：字串開頭符合上述四字元之一時補上前置單引號
 *             強制純文字。公司／姓名／老師評語等欄位來自老師/管理端輸入，
 *             信任邊界不同，本次不在範圍內。）
 *
 * v14 新增（2026-06-30）：
 *   T-SEC-25  executeBatchReview() 批次審閱同時清除學生回覆未讀旗標
 *             （修正：原本 updateDoc 只寫 { teacherReviewed: true, reviewedAt: now }，
 *             未包含 studentReplyUnread: false，導致月記若有學生回覆，
 *             老師做完批次審閱後主頁「學生有新回覆」紅點永遠不歸零，
 *             須逐一手動開評語 Modal 才能清除，使批次功能失去效用。
 *             已補上 studentReplyUnread: false，與 saveTeacherComment() 行為一致。）
 *
 * v13 新增（2026-06-29）：
 *   T-SEC-24  _openCommentModalWithUid() oldComment 設定前有 seatNo／semester／month
 *             三重身份比對，防快速切換月記導致 commentChanged 計算基準錯誤
 *
 * v12 修正（2026-06-29）：
 *   T-SEC-11  標題更正為「弱效 sanity check」，精確驗證指向 T-SEC-21
 *   T-SEC-22  標題從「STEP 1 不洗 STEP 5」更正為「由 isCommentUpdate 控制（代理 sanity check）」，
 *             如實反映清空評語 State 4→3 為語意合理的接受行為、非 bug
 *             （外部稽核指出原描述與現行行為脫鉤）
 *
 * v11 新增（2026-06-28）：
 *   T-SEC-23  saveTeacherComment() 評語未改時 teacherCommentUnread 不重新觸發（State 3→2 防護）
 *             驗證：`commentChanged = comment !== oldComment` 變數存在，且
 *             `teacherCommentUnread`／`teacherCommentUpdated` 的寫入均受 commentChanged 控制
 *             （spread 條件：`...(commentChanged ? { ... } : {})`），確保老師只讀取學生回覆後
 *             直接按儲存，不會把這兩欄重新寫入 Firestore、誤觸發學生端 State 3→2 倒退
 *             （✅ 已審閱 錯誤變回 🟠 評語已更新）。同時 T-SEC-20 補上第 4 項特徵檢查
 *             （`commentChanged` 變數存在）。
 *
 * v10 新增（2026-06-28）：
 *   T-SEC-20  saveTeacherComment() isCommentUpdate 邏輯正確（STEP 2 vs STEP 4）
 *             驗證：oldComment 為空時 isCommentUpdate=false（觸發 State 1 有新評語），
 *             oldComment 非空且新 comment 非空時 isCommentUpdate=true（觸發 State 2 評語已更新）。
 *             對應「評語測試系統」關鍵邏輯：!!( oldComment && true ) 決定 teacherCommentUpdated。
 *   T-SEC-21  saveTeacherComment() teacherCommentUnread 只在有評語時設 true
 *             驗證：comment.length==0 時 teacherCommentUnread 應為 false（STEP 1 空評語審閱），
 *             comment 非空時 teacherCommentUnread 應設為 true（STEP 2／STEP 4）。
 *   T-SEC-22  saveTeacherComment() teacherCommentUpdated 由 isCommentUpdate 控制（代理 sanity check）
 *             注意：「清空評語後 State 4→3 退化」是語意合理的接受行為（評語消失，已更新旗標無意義），
 *             非測試錯誤。測試只確認 teacherCommentUpdated 受 isCommentUpdate 控制，
 *             非硬寫 false。驗證「評語未改不重新觸發」請見 T-SEC-23。
 *
 * v9 新增（2026-06-27）：
 *   T-SEC-19  renderJournalCard() 孤兒回覆顯示警示而非整段隱藏
 *             （修正：學生重新儲存月記會把 teacherComment 歸零，但 studentReply 因
 *             merge:true 原樣保留，造成孤兒回覆完全不可見；改用
 *             (isTeacher && (hasComment || j.studentReply)) 取代原本只看
 *             hasComment 的顯示條件，並加上警示文字。對應 AI_CONTEXT.md
 *             「studentReply 孤兒狀態」決策：選擇方向 A（最小改動、保留資料），
 *             不選方向 B（resave 時清空回覆欄位）。)
 *
 * v8 修正（2026-06-26）：
 *   T-SEC-04  函式名稱修正：confirmBatchReview → openBatchReviewModal
 *             （AI_CONTEXT.md 2026-06-20 記錄「confirmBatchReview 已拆成
 *             openBatchReviewModal + executeBatchReview 兩個函式」，
 *             startVal/endVal/escapeHtml 邏輯在 openBatchReviewModal 本體，
 *             confirmBatchReview 已不存在，typeof 永遠回傳 skip 造成假通過）
 *
 * v7 新增（2026-06-23）：
 *   T-SEC-17  printJournalsPDF() 將 pdfMake getBlob() 包進 await new Promise
 *             （修正：原本 getBlob() 是 callback 式 API，沒有包成 Promise/await，
 *             導致呼叫端 finally{ hideLoading() } 在 PDF 還沒真正產生完成前就提前
 *             執行，loading 遮罩比 PDF 早消失。已由使用者人工實測確認修正後
 *             loading 會撐到 PDF 真正出現才消失。）
 *   T-SEC-18  exportSemesterPDF()／exportStudentPDF() 呼叫 printJournalsPDF()
 *             時有 await（同一個 bug 的另一半：即使函式內部包好 Promise，
 *             呼叫端沒加 await，finally 依然會提早執行）
 *
 * v6 新增（2026-06-22 第二次）：
 *   T-SEC-15  deleteStudent() 月記刪除使用 ownerEmail 雙重比對
 *             （2026-06-22 修正：原本純座號比對，座號跨學期重複分配給不同人
 *             時會誤刪對方真實月記，已用Firebase主控台實測證實並修正）
 *   T-SEC-16  deleteStudent() 非active學期會清除 /students/ 根文件
 *             （2026-06-22 修正：原本只有 syncActiveRootFromRoster() 會清，
 *             但該函式只在 semester===active 時執行，非active學期刪除學生
 *             會留下孤兒文件，已用Firebase主控台兩輪實測對照證實並修正）
 *
 * v5 新增（2026-06-22 第一次）：
 *   T-SEC-14  getTeacherJournalMonthRangeLabel() 使用西元年/月格式
 *             （2026-06-22 修正：批次刪除區間改為「2025/7~2026/1，共N筆」格式）
 *
 * v4 修正（2026-06-21）：
 *   T-SEC-06B 判斷邏輯修正：
 *   原版強制要求 finally 關鍵字，但使用者已將 hideLoading()
 *   從 finally 移入 catch 區塊（效果相同、不重複呼叫）。
 *   修正為：確認 catch 區塊（catch 後 4 行內）有 hideLoading()，
 *   不再要求 finally 關鍵字存在。
 *
 *   T-SEC-09 函式名稱修正：
 *   renderTeacherJournalCard → renderJournalCard（共用版，接受 isTeacher 參數）
 *   對應 AI_CONTEXT.md 2026-06-20 重構命名更新。
 *
 * ⚠️ T-SEC-15/16/17/18 為靜態分析（檢查原始碼字串），
 * 只能防止「日後改動時不小心退回舊寫法」，無法100%保證執行邏輯正確。
 * T-SEC-17/18 只能確認「await new Promise」與呼叫端「await」這兩個程式碼
 * 特徵存在，無法重現「loading 遮罩消失時間點」這個實際 timing 行為本身——
 * 那部分已由使用者在 2026-06-23 人工實測確認過。完整驗證仍需依賴人工測試
 * （見 AI_CONTEXT.md「deleteStudent() 跨學期邊界案例修正」章節的實測記錄）。
 */

const BASE_URL = 'https://ka-dot-dot.github.io/internship-journal/teacher.html';

async function waitForPage(page, pageId, timeout = 8000) {
  await page.waitForFunction((id) => {
    const el = document.getElementById(`page-${id}`);
    if (!el) return false;
    return !el.classList.contains('hidden');
  }, pageId, { timeout });
}

async function runTeacherTests(page, log) {
  const results = [];

  async function test(name, fn) {
    try {
      await fn();
      results.push({ name, pass: true });
      log(`  ✅ ${name}`);
    } catch (e) {
      results.push({ name, pass: false, error: e.message.split('\n')[0] });
      log(`  ❌ ${name}`);
      log(`     原因：${e.message.split('\n')[0]}`);
      try {
        const safe = name.replace(/[^\w\u4e00-\u9fff]/g, '_');
        await page.screenshot({ path: `screenshots/teacher_FAIL_${safe}.png` });
      } catch (_) {}
    }
  }

  log('\n【老師端】開始測試');
  await page.goto(BASE_URL);

  // ════════════════════════════════════════
  // T-01 ～ T-10  基本載入與頁籤切換
  // ════════════════════════════════════════

  await test('T-01 老師端頁面正常載入', async () => {
    await page.waitForFunction(() => {
      const dashboard = document.getElementById('page-t-dashboard');
      return dashboard !== null && document.body.textContent.length > 100;
    }, { timeout: 20000 });
  });

  await test('T-02 主頁統計數字載入', async () => {
    // 等待 stat-total-students 有任何非空值（-、數字均可）
    await page.waitForFunction(() => {
      const el = document.getElementById('stat-total-students');
      return el && el.textContent.trim() !== '' && el.textContent.trim() !== '載入中...';
    }, { timeout: 25000 });
  });

  const tabs = [
    { id: 't-students',  label: 'T-03 切換到學生管理' },
    { id: 't-journals',  label: 'T-04 切換到月記管理' },
    { id: 't-stats',     label: 'T-05 切換到統計' },
    { id: 't-deadline',  label: 'T-06 切換到截止日管理' },
    { id: 't-export',    label: 'T-07 切換到匯出' },
    { id: 't-settings',  label: 'T-08 切換到設定' },
    { id: 't-admin',     label: 'T-09 切換到管理員設定' },
    { id: 't-dashboard', label: 'T-10 切回主頁' },
  ];
  for (const tab of tabs) {
    await test(tab.label, async () => {
      await page.evaluate((id) => showPage(id), tab.id);
      await waitForPage(page, tab.id, 6000);
    });
  }

  // ════════════════════════════════════════
  // T-11 ～ T-18  功能測試
  // ════════════════════════════════════════

  await test('T-11 學生管理表格有資料', async () => {
    await page.evaluate(() => showPage('t-students'));
    await waitForPage(page, 't-students', 6000);
    await page.waitForFunction(() => {
      const tbody = document.querySelector('#students-table-body');
      return tbody && tbody.children.length > 0;
    }, { timeout: 20000 });
  });

  await test('T-12 月記管理可以載入', async () => {
    await page.evaluate(() => showPage('t-journals'));
    await waitForPage(page, 't-journals', 6000);
    // 確認查詢按鈕（onclick="queryJournals()"）與清單容器均存在
    await page.waitForFunction(() => {
      const btn = document.querySelector('button[onclick*="queryJournals"]');
      const list = document.getElementById('t-journals-list');
      return btn !== null && list !== null;
    }, { timeout: 10000 });
  });

  // T-13：查詢按鈕是 onclick="queryJournals()"，queryJournals() 內部呼叫 loadTeacherJournals()
  await test('T-13 月記管理查詢按鈕存在且可呼叫', async () => {
    await page.evaluate(() => showPage('t-journals'));
    await waitForPage(page, 't-journals', 6000);

    // 確認按鈕存在
    const btnExists = await page.evaluate(() =>
      document.querySelector('button[onclick*="queryJournals"]') !== null
    );
    if (!btnExists) throw new Error('找不到月記查詢按鈕（queryJournals）');

    // 確認函式可呼叫
    const fnExists = await page.evaluate(() =>
      typeof queryJournals === 'function'
    );
    if (!fnExists) throw new Error('找不到 queryJournals 函式');

    // 直接呼叫，確認不拋出例外
    await page.evaluate(() => queryJournals());

    // 清單容器存在即通過（有無資料皆可）
    await page.waitForFunction(() =>
      document.getElementById('t-journals-list') !== null
    , { timeout: 10000 });
  });

  await test('T-13B 月記卡片內容正確顯示（無亂碼）', async () => {
    await page.evaluate(() => showPage('t-journals'));
    await waitForPage(page, 't-journals', 6000);
    const hasCards = await page.waitForFunction(() => {
      const list = document.querySelector('#t-journals-list');
      return list && list.querySelectorAll('.journal-card, .card').length > 0;
    }, { timeout: 20000 }).catch(() => false);
    if (!hasCards) return;

    const result = await page.evaluate(() => {
      const cards = document.querySelectorAll('#t-journals-list .journal-card, #t-journals-list .card');
      if (!cards.length) return { skip: true };
      const issues = [];
      cards.forEach((card, i) => {
        const text = card.textContent || '';
        if (text.includes('&amp;') || text.includes('&lt;') || text.includes('&gt;'))
          issues.push(`卡片 ${i + 1} 含有未正確渲染的 HTML 實體`);
        if (card.innerHTML.toLowerCase().includes('<script'))
          issues.push(`卡片 ${i + 1} 含有 script 標籤`);
      });
      return { skip: false, issues };
    });
    if (result && !result.skip && result.issues.length > 0)
      throw new Error(result.issues.join('；'));
  });

  await test('T-14 截止日表格有載入', async () => {
    await page.evaluate(() => showPage('t-deadline'));
    await waitForPage(page, 't-deadline', 6000);
    await page.waitForFunction(() =>
      document.querySelector('#deadlines-table-body') !== null
    , { timeout: 15000 });
  });

  await test('T-15 統計頁有載入', async () => {
    await page.evaluate(() => showPage('t-stats'));
    await waitForPage(page, 't-stats', 10000);
    await page.waitForFunction(() =>
      document.querySelector('#submit-stats-content, .stats-section, table') !== null
    , { timeout: 15000 });
  });

  await test('T-16 匯出頁有載入', async () => {
    await page.evaluate(() => showPage('t-export'));
    await waitForPage(page, 't-export', 6000);
    await page.waitForFunction(() => {
      const pg = document.getElementById('page-t-export');
      return pg && pg.textContent.trim().length > 10;
    }, { timeout: 10000 });
  });

  await test('T-17 匯出頁有學生可選', async () => {
    await page.evaluate(() => showPage('t-export'));
    await waitForPage(page, 't-export', 6000);
    await page.waitForFunction(() => {
      const list = document.querySelector('#export-student-list, #export-list, select');
      return list && (list.children.length > 0 || list.options?.length > 0);
    }, { timeout: 20000 });
  });

  await test('T-18 設定頁正常顯示', async () => {
    await page.evaluate(() => showPage('t-settings'));
    await waitForPage(page, 't-settings', 6000);
  });

  // ════════════════════════════════════════
  // T-SEC-01 ～ T-SEC-08  安全性測試
  // ════════════════════════════════════════

  await test('T-SEC-01 escapeHtml() 正確阻擋 XSS payload', async () => {
    await page.evaluate(() => { window.__xss_fired = false; });
    const xssBlocked = await page.evaluate(() => {
      if (typeof escapeHtml !== 'function') return true;
      const payload = '<img src=x onerror="window.__xss_fired=true">';
      const escaped = escapeHtml(payload);
      const div = document.createElement('div');
      div.innerHTML = escaped;
      document.body.appendChild(div);
      return new Promise(resolve => setTimeout(() => {
        document.body.removeChild(div);
        resolve(!window.__xss_fired);
      }, 200));
    });
    if (!xssBlocked) throw new Error('escapeHtml() 未正確阻擋 XSS，onerror 被執行');
  });

  await test('T-SEC-02 jsArg() 正確 escape onclick 參數（含單引號與尖括號）', async () => {
    const result = await page.evaluate(() => {
      if (typeof jsArg !== 'function') return { skip: true };
      const cases = ["O'Brien", '<script>alert(1)<\/script>', '"); drop table--', "test'; alert(1); //"];
      const failures = [];
      cases.forEach(input => {
        const out = jsArg(input);
        if (out.includes("'") || out.includes('<') || out.includes('>'))
          failures.push(`輸入「${input}」→ 輸出「${out}」含危險字元`);
      });
      return { skip: false, failures };
    });
    if (result.skip) return;
    if (result.failures.length > 0) throw new Error(result.failures.join('；'));
  });

  await test('T-SEC-03 loadBindingList() 使用 escapeHtml 和 jsArg', async () => {
    const result = await page.evaluate(() => {
      const fnStr = (typeof loadBindingList === 'function') ? loadBindingList.toString() : '';
      if (!fnStr) return { skip: true };
      return {
        skip: false,
        hasEscapeSeatNo:      fnStr.includes('escapeHtml') && fnStr.includes('seatNo'),
        hasEscapeStudentName: fnStr.includes('escapeHtml') && fnStr.includes('studentName'),
        hasEscapeEmail:       fnStr.includes('escapeHtml') && fnStr.includes('email'),
        hasJsArgOnClick:      fnStr.includes('jsArg'),
      };
    });
    if (result.skip) return;
    if (!result.hasEscapeSeatNo)      throw new Error('loadBindingList() 的 seatNo 未使用 escapeHtml()');
    if (!result.hasEscapeStudentName) throw new Error('loadBindingList() 的 studentName 未使用 escapeHtml()');
    if (!result.hasEscapeEmail)       throw new Error('loadBindingList() 的 email 未使用 escapeHtml()');
    if (!result.hasJsArgOnClick)      throw new Error('loadBindingList() 的 onclick 未使用 jsArg()');
  });

  await test('T-SEC-04 confirmBatchReview() 日期值插入 innerHTML 前有 escapeHtml', async () => {
    // 2026-06-20 重構：confirmBatchReview 已拆成 openBatchReviewModal（顯示確認 Modal）
    // + executeBatchReview（實際執行），startVal/endVal/escapeHtml 在 openBatchReviewModal 本體。
    const result = await page.evaluate(() => {
      const fnStr = (typeof openBatchReviewModal === 'function') ? openBatchReviewModal.toString() : '';
      if (!fnStr) return { skip: true };
      return {
        skip: false,
        hasEscapeStart: fnStr.includes('escapeHtml') && fnStr.includes('startVal'),
        hasEscapeEnd:   fnStr.includes('escapeHtml') && fnStr.includes('endVal'),
      };
    });
    if (result.skip) return;
    if (!result.hasEscapeStart) throw new Error('openBatchReviewModal() 的 startVal 未使用 escapeHtml()');
    if (!result.hasEscapeEnd)   throw new Error('openBatchReviewModal() 的 endVal 未使用 escapeHtml()');
  });

  await test('T-SEC-05 學期 select 的 key 和 label 有 escapeHtml', async () => {
    const result = await page.evaluate(() => {
      const fnStr = (typeof populateSemesterSelects === 'function') ? populateSemesterSelects.toString() : '';
      if (!fnStr) return { skip: true };
      return {
        skip: false,
        hasEscapeKey:   fnStr.includes('escapeHtml') && fnStr.includes('key'),
        hasEscapeLabel: fnStr.includes('escapeHtml') && fnStr.includes('label'),
      };
    });
    if (result.skip) return;
    if (!result.hasEscapeKey)   throw new Error('populateSemesterSelects() 的 s.key 未使用 escapeHtml()');
    if (!result.hasEscapeLabel) throw new Error('populateSemesterSelects() 的 s.label 未使用 escapeHtml()');
  });

  await test('T-SEC-06 關鍵函式均有 try/catch/finally 防 loading 卡死（原有 8 個）', async () => {
    const result = await page.evaluate(() => {
      const checks = [
        'removeBinding', 'loadBindingList', 'loadDeadlinesTable',
        'loadTeacherDashboard', 'removeAdmin', 'exportAllStatsExcel',
        'deleteDeadline', 'saveAllDeadlines',
      ];
      const missing = [];
      checks.forEach(name => {
        const fn = window[name];
        if (!fn) return;
        const str = fn.toString();
        const lacks = [
          !str.includes('try')     && 'try',
          !str.includes('catch')   && 'catch',
          !str.includes('finally') && 'finally',
        ].filter(Boolean).join('/');
        if (lacks) missing.push(`${name}() 缺少 ${lacks}`);
      });
      return { missing };
    });
    if (result.missing.length > 0) throw new Error(result.missing.join('；'));
  });

  // T-SEC-06B：2026-06-11 補修的 10 個函式（原 T-SEC-06 沒有涵蓋）
  // 2026-06-21 判斷邏輯修正：
  //   原本要求 finally 關鍵字，但使用者已將 hideLoading() 從 finally 移入 catch，
  //   效果相同（失敗路徑一定執行 hideLoading），不再強制要求 finally 的存在。
  //   改為：確認 try / catch 存在，且 catch 後 4 行內有 hideLoading()。
  await test('T-SEC-06B 2026-06-11 補修的 10 個函式的 catch 均有 hideLoading()', async () => {
    const result = await page.evaluate(() => {
      const checks = [
        'deleteSelectedSemesterData', 'addAdmin', 'bindStudent',
        'loadStudentsTable', 'bindStudentInline', 'saveStudent',
        'deleteStudent', 'importStudents', 'saveTeacherComment',
        'executeBatchReview',
      ];
      const missing = [];
      checks.forEach(name => {
        const fn = window[name];
        if (!fn) return; // 函式不存在時跳過（不算失敗）
        const str = fn.toString();
        if (!str.includes('try') || !str.includes('catch')) {
          missing.push(`${name}() 缺少 try/catch`);
          return;
        }
        if (!str.includes('hideLoading')) {
          missing.push(`${name}() 缺少 hideLoading()`);
          return;
        }
        // 確認 catch 後 4 行內有 hideLoading（或在 finally 內也算通過）
        const hasCatchHide = str.split('\n').some((line, i, lines) => {
          if (!line.includes('} catch') && !line.includes('catch(') && !line.includes('catch (')) return false;
          const next4 = lines.slice(i, i + 5).join('\n');
          return next4.includes('hideLoading') || next4.includes('finally');
        });
        if (!hasCatchHide) {
          missing.push(`${name}() 的 catch 區塊未包含 hideLoading()（loading 失敗時可能卡住）`);
        }
      });
      return { missing };
    });
    if (result.missing.length > 0) throw new Error(result.missing.join('；'));
  });

  await test('T-SEC-07 刪除月記後立即更新 _teacherJournalsCache', async () => {
    const result = await page.evaluate(() => {
      const fns = ['executeDeleteJournal', 'executeTeacherBatchDelete'];
      const missing = [];
      fns.forEach(name => {
        const fn = window[name];
        if (!fn) return;
        if (!fn.toString().includes('_teacherJournalsCache'))
          missing.push(`${name}() 未更新 _teacherJournalsCache`);
      });
      return { missing };
    });
    if (result.missing.length > 0) throw new Error(result.missing.join('；'));
  });

  // T-SEC-08：Firestore 失敗後 loading 不卡住
  // 修正：用 classList.contains('hidden') 判斷（.hidden { display:none !important }）
  // 不用 getComputedStyle，避免導航後頁面重置導致誤判
  await test('T-SEC-08 Firestore 失敗後 loading 遮罩不殘留', async () => {
    // 確保頁面在乾淨狀態
    await page.evaluate(() => { if (typeof showPage === 'function') showPage('t-dashboard'); });
    await waitForPage(page, 't-dashboard', 6000);

    // 攔截 Firestore，再觸發一次 loadTeacherDashboard
    await page.route('**/firestore.googleapis.com/**', route => route.abort());
    // 等這次呼叫本身結束（finally 已執行）。主頁讀取限時為 20 秒，最多等 30 秒
    const finished = await page.evaluate(() => {
      if (typeof loadTeacherDashboard !== 'function') return true;
      return Promise.race([
        loadTeacherDashboard().then(() => true),
        new Promise(resolve => setTimeout(() => resolve(false), 30000)),
      ]);
    });

    // 用 classList 判斷（.hidden { display:none !important }）
    const loadingStuck = await page.evaluate(() => {
      const overlay = document.getElementById('loading-overlay');
      if (!overlay) return false;
      return !overlay.classList.contains('hidden');
    });

    await page.unroute('**/firestore.googleapis.com/**');

    if (!finished) throw new Error('loadTeacherDashboard() 超過 30 秒仍未結束');
    if (loadingStuck) throw new Error('Firestore 失敗後 loading 遮罩殘留，finally 區塊未執行 hideLoading()');
  });

  // ════════════════════════════════════════
  // T-SEC-09 ～ T-SEC-13  補強測試（原先未覆蓋項目）
  // ════════════════════════════════════════

  // 2026-06-21 更新：函式已重構為共用版 renderJournalCard(j, isTeacher)
  // 對應 AI_CONTEXT.md 2026-06-20 命名修正（renderTeacherJournalCard 已移除）
  await test('T-SEC-09 renderJournalCard() 使用 escapeHtml 和 jsArg', async () => {
    const result = await page.evaluate(() => {
      // 優先找共用版（2026-06-20 重構後），找不到再找舊版（向下兼容）
      const fn = window['renderJournalCard'] || window['renderTeacherJournalCard'];
      const fnStr = (typeof fn === 'function') ? fn.toString() : '';
      if (!fnStr) return { skip: true };
      return {
        skip: false,
        hasEscapeHtml: fnStr.includes('escapeHtml'),
        hasJsArg:      fnStr.includes('jsArg'),
      };
    });
    if (result.skip) return;
    if (!result.hasEscapeHtml) throw new Error('renderJournalCard() 未使用 escapeHtml()');
    if (!result.hasJsArg)      throw new Error('renderJournalCard() 的 onclick 未使用 jsArg()');
  });

  await test('T-SEC-10 loadSalaryPhotoOnDemand() 使用 escapeHtml 且錯誤用 toast()', async () => {
    const result = await page.evaluate(() => {
      const fnStr = (typeof loadSalaryPhotoOnDemand === 'function') ? loadSalaryPhotoOnDemand.toString() : '';
      if (!fnStr) return { skip: true };
      return {
        skip: false,
        hasEscapeHtml: fnStr.includes('escapeHtml'),
        hasToast:      fnStr.includes('toast(') || fnStr.includes('toast(`') || fnStr.includes("toast('"),
      };
    });
    if (result.skip) return;
    if (!result.hasEscapeHtml) throw new Error('loadSalaryPhotoOnDemand() 未使用 escapeHtml()');
    if (!result.hasToast)      throw new Error('loadSalaryPhotoOnDemand() 錯誤處理未使用 toast()');
  });

  await test('T-SEC-11 saveTeacherComment() 含有 teacherCommentUnread 寫入路徑（弱效 sanity check）', async () => {
    // ⚠️  此測試為弱效 sanity check，精確驗證請見 T-SEC-21。
    //
    // 歷史背景：此測試原意是確認 saveTeacherComment() 有寫入 teacherCommentUnread: true，
    // 但在「評語未改時不重新觸發未讀旗標」修正（commentChanged 守衛）後，
    // 寫法已改為 ...(commentChanged ? { teacherCommentUnread: comment.length > 0 } : {})，
    // 不再有字面 teacherCommentUnread: true。
    // 此測試仍能通過（fnStr 含 teacherCommentUnread 與 true（後者來自 teacherReviewed: true）），
    // 但驗證的意圖與原始設計已不同。
    //
    // T-SEC-21 是更精確的替代測試，確認 teacherCommentUnread 有條件式寫入邏輯，
    // 空評語路徑不會誤設 true；本測試僅作為「函式至少含相關字串」的最低防線。
    const result = await page.evaluate(() => {
      const fnStr = (typeof saveTeacherComment === 'function') ? saveTeacherComment.toString() : '';
      if (!fnStr) return { skip: true };
      return {
        skip: false,
        hasUnreadRef: fnStr.includes('teacherCommentUnread'),
      };
    });
    if (result.skip) return;
    if (!result.hasUnreadRef)
      throw new Error(
        'saveTeacherComment() 找不到 teacherCommentUnread 字串，' +
        '學生的「有新評語」通知機制可能已被移除'
      );
  });

  await test('T-SEC-12 loadDeadlineInfo() 日期欄位使用 escapeHtml 防 XSS', async () => {
    // loadDeadlineInfo() 只渲染日期文字（openDate / closeDate），沒有 onclick，
    // 因此只需確認 escapeHtml() 有被使用，不需要 jsArg()。
    const result = await page.evaluate(() => {
      const fnStr = (typeof loadDeadlineInfo === 'function') ? loadDeadlineInfo.toString() : '';
      if (!fnStr) return { skip: true };
      return {
        skip: false,
        hasEscapeHtml: fnStr.includes('escapeHtml'),
      };
    });
    if (result.skip) return;
    if (!result.hasEscapeHtml) throw new Error('loadDeadlineInfo() 未使用 escapeHtml()（日期欄位有 XSS 風險）');
  });

  await test('T-SEC-13 safeNumber() 函式已定義且可正常運作', async () => {
    const result = await page.evaluate(() => {
      if (typeof safeNumber !== 'function') return { skip: false, ok: false, msg: 'safeNumber 函式不存在' };
      // 驗證基本行為：數字通過、非數字/null/undefined 回傳 0（或預設值）
      const n1 = safeNumber(42);
      const n2 = safeNumber(null);
      const n3 = safeNumber(undefined);
      const n4 = safeNumber('abc');
      if (typeof n1 !== 'number') return { skip: false, ok: false, msg: `safeNumber(42) 應回傳數字，實際回傳 ${typeof n1}` };
      if (typeof n2 !== 'number') return { skip: false, ok: false, msg: `safeNumber(null) 應回傳數字，實際回傳 ${typeof n2}` };
      if (typeof n3 !== 'number') return { skip: false, ok: false, msg: `safeNumber(undefined) 應回傳數字，實際回傳 ${typeof n3}` };
      return { skip: false, ok: true };
    });
    if (result.skip) return;
    if (!result.ok) throw new Error(result.msg);
  });
  // ════════════════════════════════════════
  // T-SEC-14  批次刪除月記區間改西元年/月格式（2026-06-22）
  // 對應 AI_CONTEXT.md 2026-06-22 變更：
  //   getTeacherJournalMonthRangeLabel() 改用 toCEYearMonth() 轉換，
  //   格式從「7月 ～ 1月，共N筆」改為「2025/7~2026/1，共N筆」
  // ════════════════════════════════════════

  await test('T-SEC-14 getTeacherJournalMonthRangeLabel() 使用西元年/月格式', async () => {
    const result = await page.evaluate(() => {
      const fnStr = (typeof getTeacherJournalMonthRangeLabel === 'function')
        ? getTeacherJournalMonthRangeLabel.toString() : '';
      if (!fnStr) return { skip: true };

      // 特徵1：有 toCEYearMonth 西元年換算邏輯
      const hasCEConvert = fnStr.includes('toCEYearMonth') || fnStr.includes('1911');

      // 特徵2：不再回傳裸月份字串（不應再出現 `月，共` 或 `月 ～` 格式）
      const hasBareMonth =
        fnStr.includes('月，共') ||
        fnStr.includes('月 ～') ||
        fnStr.includes('月～');

      // 特徵3：回傳格式包含 / 分隔的年/月
      const hasSlashFormat = fnStr.includes("'/'") || fnStr.includes('"/"') ||
                             fnStr.includes('year') || fnStr.includes('/');

      return { skip: false, hasCEConvert, hasBareMonth, hasSlashFormat };
    });

    if (result.skip) return;
    if (!result.hasCEConvert)
      throw new Error('getTeacherJournalMonthRangeLabel() 未使用西元年換算邏輯（toCEYearMonth / 1911）');
    if (result.hasBareMonth)
      throw new Error('getTeacherJournalMonthRangeLabel() 仍回傳裸月份格式（「X月～Y月」），應改為西元年/月格式');
  });

  // ════════════════════════════════════════
  // T-SEC-15 ～ T-SEC-16  deleteStudent() 跨學期邊界案例修正（2026-06-22 第二次）
  // 對應 AI_CONTEXT.md「deleteStudent() 跨學期邊界案例修正」章節：
  //   ①月記刪除改用「座號＋ownerEmail」雙重比對，避免座號跨學期重複分配給
  //     不同人時誤刪對方真實月記（純座號比對已用Firebase主控台實測證實會誤刪）。
  //   ②非active學期刪除學生時，補上手動刪除 /students/{semester}_{seatNo}
  //     根文件，避免孤兒文件殘留、被老師主頁「本月未繳名單」誤抓進統計。
  // 以下為靜態分析（檢查原始碼是否包含關鍵字），無法100%保證執行邏輯正確，
  // 但可防止日後改動時不小心退回舊寫法。完整驗證見 AI_CONTEXT.md 實測記錄。
  // ════════════════════════════════════════

  await test('T-SEC-15 deleteStudent() 月記刪除使用 ownerEmail 雙重比對', async () => {
    const result = await page.evaluate(() => {
      const fnStr = (typeof deleteStudent === 'function') ? deleteStudent.toString() : '';
      if (!fnStr) return { skip: true };
      return {
        skip: false,
        hasSeatNoFilter: fnStr.includes('seatNo'),
        hasOwnerEmail:   fnStr.includes('ownerEmail'),
        hasTargetEmail:  fnStr.includes('targetEmail'),
      };
    });
    if (result.skip) return;
    if (!result.hasSeatNoFilter)
      throw new Error('deleteStudent() 找不到 seatNo 篩選邏輯，函式可能已被大幅改寫，需重新確認');
    if (!result.hasOwnerEmail)
      throw new Error('deleteStudent() 月記刪除未使用 ownerEmail 比對，可能退回純座號比對——座號跨學期重複分配給不同人時會誤刪對方真實月記');
    if (!result.hasTargetEmail)
      throw new Error('deleteStudent() 找不到 targetEmail 變數，座號+信箱雙重比對邏輯可能已被移除');
  });

  await test('T-SEC-16 deleteStudent() 非active學期會清除 /students/ 根文件', async () => {
    const result = await page.evaluate(() => {
      const fnStr = (typeof deleteStudent === 'function') ? deleteStudent.toString() : '';
      if (!fnStr) return { skip: true };
      return {
        skip: false,
        hasActiveSync:        fnStr.includes('syncActiveRootFromRoster'),
        hasStudentsDocDelete: /doc\(\s*db\s*,\s*['"]students['"]/.test(fnStr),
      };
    });
    if (result.skip) return;
    if (!result.hasActiveSync)
      throw new Error('deleteStudent() 找不到 syncActiveRootFromRoster() 呼叫，active學期分支可能已被移除');
    if (!result.hasStudentsDocDelete)
      throw new Error('deleteStudent() 的非active學期分支找不到對 /students/ 文件的 deleteDoc，可能退回「只在active時才清理」的舊寫法，會在非active學期留下孤兒文件');
  });

  // ════════════════════════════════════════
  // T-SEC-17 ～ T-SEC-18  printJournalsPDF() loading 提早消失修正（2026-06-23）
  // 對應本次修正：pdfMake.createPdf().getBlob() 是 callback 式 API，
  //   原本沒有包成 Promise/await，呼叫端 finally{ hideLoading() } 會在
  //   PDF 還沒真正產生完成前就提前執行。修法分兩處：
  //   ①printJournalsPDF() 內部把 getBlob() 包進 await new Promise(...)
  //   ②exportSemesterPDF()／exportStudentPDF() 呼叫 printJournalsPDF() 時加 await
  //   （只修①不修②，或反過來，loading 提早消失的問題都不會真正解決）
  // 以下為靜態分析（檢查原始碼字串），無法重現「loading 何時消失」這個實際
  // timing 行為，只能確認程式碼特徵仍存在、防止日後改動退回舊寫法。
  // ════════════════════════════════════════

  await test('T-SEC-17 printJournalsPDF() 將 getBlob() 包進 await new Promise', async () => {
    const result = await page.evaluate(() => {
      const fnStr = (typeof printJournalsPDF === 'function') ? printJournalsPDF.toString() : '';
      if (!fnStr) return { skip: true };
      return {
        skip: false,
        hasGetBlob:      fnStr.includes('getBlob'),
        hasAwaitPromise: fnStr.includes('await new Promise'),
        hasResolveCall:  /resolve\s*\(\s*\)/.test(fnStr),
      };
    });
    if (result.skip) return;
    if (!result.hasGetBlob)
      throw new Error('printJournalsPDF() 找不到 getBlob() 呼叫，函式可能已被大幅改寫，需重新確認');
    if (!result.hasAwaitPromise)
      throw new Error('printJournalsPDF() 的 getBlob() 沒有包進 await new Promise(...)，可能退回沒等待 PDF 產生完成就提前 return 的舊寫法，導致 loading 遮罩比 PDF 早消失');
    if (!result.hasResolveCall)
      throw new Error('printJournalsPDF() 的 Promise 找不到 resolve() 呼叫，await 可能永遠不會完成（卡住）或包裝方式有誤');
  });

  await test('T-SEC-18 exportSemesterPDF()／exportStudentPDF() 呼叫 printJournalsPDF() 時有 await', async () => {
    const result = await page.evaluate(() => {
      const semFnStr = (typeof exportSemesterPDF === 'function') ? exportSemesterPDF.toString() : '';
      const stuFnStr = (typeof exportStudentPDF === 'function') ? exportStudentPDF.toString() : '';
      if (!semFnStr && !stuFnStr) return { skip: true };
      return {
        skip: false,
        semHasCall:  semFnStr.includes('printJournalsPDF'),
        semHasAwait: /await\s+printJournalsPDF/.test(semFnStr),
        stuHasCall:  stuFnStr.includes('printJournalsPDF'),
        stuHasAwait: /await\s+printJournalsPDF/.test(stuFnStr),
      };
    });
    if (result.skip) return;
    if (result.semHasCall && !result.semHasAwait)
      throw new Error('exportSemesterPDF() 呼叫 printJournalsPDF() 時沒有 await，finally{ hideLoading() } 仍會在 PDF 產生完成前提早執行');
    if (result.stuHasCall && !result.stuHasAwait)
      throw new Error('exportStudentPDF() 呼叫 printJournalsPDF() 時沒有 await，finally{ hideLoading() } 仍會在 PDF 產生完成前提早執行');
  });

  // ════════════════════════════════════════
  // T-SEC-19  renderJournalCard() 孤兒回覆不再整段隱藏（2026-06-27）
  // 對應本次修正：學生重新儲存月記會把 teacherComment 歸零，但 studentReply 因
  //   saveJournal() 的 merge:true 原樣保留，造成「有回覆、評語卻已消失」的孤兒狀態
  //   （已知邊界案例，見 AI_CONTEXT.md）。舊版用 (isTeacher && hasComment) 當作整個
  //   對話串區塊的顯示條件，hasComment 為 false 時會連帶把孤兒回覆一起藏起來，
  //   老師端完全看不到、主頁紅點點進去也找不到上下文。
  //   修法：改用 (isTeacher && (hasComment || j.studentReply))，且在 !hasComment 時
  //   額外顯示一行警示文字，說明評語已被清除、回覆已失去原始上下文。
  // 以下為靜態分析（檢查原始碼字串），無法重現實際渲染結果，只能確認程式碼特徵
  // 仍存在、防止日後改動退回舊寫法。
  // ════════════════════════════════════════

  await test('T-SEC-19 renderJournalCard() 孤兒回覆顯示警示而非整段隱藏', async () => {
    const result = await page.evaluate(() => {
      const fn = window['renderJournalCard'];
      const fnStr = (typeof fn === 'function') ? fn.toString() : '';
      if (!fnStr) return { skip: true };
      return {
        skip: false,
        hasOrGate:      /hasComment\s*\|\|\s*j\.studentReply/.test(fnStr),
        hasOrphanFlag:  fnStr.includes('orphanReply'),
        hasWarningText: fnStr.includes('評語已被清除'),
      };
    });
    if (result.skip) return;
    if (!result.hasOrGate)
      throw new Error('renderJournalCard() 對話串區塊顯示條件未包含 (hasComment || j.studentReply)，孤兒回覆仍會被整段隱藏');
    if (!result.hasOrphanFlag)
      throw new Error('renderJournalCard() 找不到 orphanReply 判斷邏輯，可能已被改寫，需重新確認孤兒回覆是否仍會顯示');
    if (!result.hasWarningText)
      throw new Error('renderJournalCard() 缺少孤兒回覆的警示文字，老師看到回覆但仍會不知道評語已被清空');
  });

  // ════════════════════════════════════════
  // T-SEC-20 ～ T-SEC-22  saveTeacherComment() 評語旗標邏輯（2026-06-28）
  // 對應「評語測試系統」STEP 1～4 的 Firebase 寫入邏輯：
  //
  //   STEP 1（老師存空評語）：
  //     teacherReviewed=true, teacherComment="",
  //     teacherCommentUnread=false（comment.length==0 不設 true）
  //     teacherCommentUpdated 不動（或維持 false）
  //
  //   STEP 2（老師首次存有文字評語；oldComment="" 即空）：
  //     teacherCommentUnread=true
  //     isCommentUpdate = !!('' && true) = false → teacherCommentUpdated=false → State 1 🔴
  //
  //   STEP 4（老師改評語；oldComment="第一次評語" 非空）：
  //     teacherCommentUnread=true
  //     isCommentUpdate = !!('第一次評語' && true) = true → teacherCommentUpdated=true → State 2 🟠
  //
  // 以下三項均為靜態分析（檢查 saveTeacherComment 原始碼字串），
  // 無法重現實際 Firestore 寫入結果（那部分已由 STEP 1～4 人工驗證確認），
  // 只能確認程式碼特徵仍存在、防止日後改動退回舊寫法。
  // ════════════════════════════════════════

  await test('T-SEC-20 saveTeacherComment() isCommentUpdate 邏輯（oldComment 非空才設 Updated）', async () => {
    // 對應「評語測試系統」關鍵邏輯說明：
    //   isCommentUpdate = !!(oldComment && comment)
    //   STEP 2：oldComment='' → false（State 1 🔴 有新評語）
    //   STEP 4：oldComment='第一次評語' → true（State 2 🟠 評語已更新）
    const result = await page.evaluate(() => {
      const fnStr = (typeof saveTeacherComment === 'function') ? saveTeacherComment.toString() : '';
      if (!fnStr) return { skip: true };

      // 特徵 1：有 isCommentUpdate 變數
      const hasIsCommentUpdate = fnStr.includes('isCommentUpdate');

      // 特徵 2：isCommentUpdate 依賴 oldComment（必須讀取儲存前的舊評語值）
      const readsOldComment = fnStr.includes('oldComment');

      // 特徵 3：teacherCommentUpdated 的值由 isCommentUpdate 決定
      //  正確寫法之一：teacherCommentUpdated: isCommentUpdate
      //  或：teacherCommentUpdated: isCommentUpdate ? true : false
      const updatedUsesFlag =
        /teacherCommentUpdated\s*:\s*isCommentUpdate/.test(fnStr) ||
        /teacherCommentUpdated.*isCommentUpdate/.test(fnStr);

      // 特徵 4（2026-06-28 新增）：commentChanged 變數存在
      // 修正前只靠「舊值是否存在」，改為用字串等值比對才算真的更新
      const hasCommentChanged = fnStr.includes('commentChanged');

      return { skip: false, hasIsCommentUpdate, readsOldComment, updatedUsesFlag, hasCommentChanged };
    });
    if (result.skip) return;
    if (!result.hasIsCommentUpdate)
      throw new Error(
        'saveTeacherComment() 找不到 isCommentUpdate 變數，' +
        'STEP 2（首次評語）與 STEP 4（修改評語）可能都觸發同一個 State，無法區分 State 1/State 2'
      );
    if (!result.readsOldComment)
      throw new Error(
        'saveTeacherComment() 找不到 oldComment，' +
        '無法判斷本次儲存是「新增評語」(State 1) 還是「修改評語」(State 2)'
      );
    if (!result.updatedUsesFlag)
      throw new Error(
        'saveTeacherComment() 的 teacherCommentUpdated 未以 isCommentUpdate 決定，' +
        '可能硬寫成固定值，STEP 2 與 STEP 4 的 State 無法正確分流'
      );
    if (!result.hasCommentChanged)
      throw new Error(
        'saveTeacherComment() 找不到 commentChanged，' +
        '「評語未改直接儲存」仍會把 isCommentUpdate 誤判為 true，' +
        '觸發 State 3→2 錯誤轉換'
      );
  });

  await test('T-SEC-21 saveTeacherComment() teacherCommentUnread：有評語才設 true', async () => {
    // 對應 STEP 1（空評語審閱）：
    //   teacherCommentUnread 應為 false（comment.length==0 不提醒學生）
    // 對應 STEP 2／STEP 4（有文字評語）：
    //   teacherCommentUnread 應設為 true（提醒學生有新/更新評語）
    // 若 saveTeacherComment 對空評語也設 teacherCommentUnread=true，
    // 學生端會永遠顯示 🔴（無法到達 State 3 ✅ 已審閱）。
    const result = await page.evaluate(() => {
      const fnStr = (typeof saveTeacherComment === 'function') ? saveTeacherComment.toString() : '';
      if (!fnStr) return { skip: true };

      // 特徵 1：有條件判斷 comment 是否為空（length / 非空字串判斷）
      const checksCommentEmpty =
        fnStr.includes('comment.length') ||
        fnStr.includes('comment &&') ||
        fnStr.includes('!!comment') ||
        fnStr.includes('comment.trim()') ||
        /comment\s*!==?\s*['"][\s]*['"]/.test(fnStr) ||
        /comment\s*==\s*['"][\s]*['"]/.test(fnStr);

      // 特徵 2：teacherCommentUnread 不是硬寫 true（若有條件分支設 false 即可）
      const hasUnreadFalse  = /teacherCommentUnread\s*:\s*false/.test(fnStr);
      const hasUnreadTrue   = /teacherCommentUnread\s*:\s*true/.test(fnStr);

      // 合理的正確寫法之一：teacherCommentUnread: comment.length > 0
      // 或在 if(comment) 分支設 true，else 分支設 false
      const hasConditionalUnread =
        /teacherCommentUnread\s*:\s*(?:comment(?:\.length\s*>?\s*0|\.trim\(\)|\s*!==?\s*['"][\s]*)|\!\!comment)/.test(fnStr) ||
        (checksCommentEmpty && hasUnreadFalse && hasUnreadTrue);

      return { skip: false, checksCommentEmpty, hasUnreadFalse, hasUnreadTrue, hasConditionalUnread };
    });
    if (result.skip) return;
    if (!result.checksCommentEmpty)
      throw new Error(
        'saveTeacherComment() 未偵測到 comment 是否為空的判斷，' +
        'STEP 1（空評語審閱）可能會把 teacherCommentUnread 設為 true，' +
        '學生端無法到達 State 3（✅ 已審閱）'
      );
    if (!result.hasConditionalUnread && !result.hasUnreadFalse)
      throw new Error(
        'saveTeacherComment() 找不到 teacherCommentUnread:false 的寫入路徑，' +
        'STEP 1 空評語審閱後學生端永遠顯示 🔴 而非 ✅'
      );
  });

  await test('T-SEC-22 saveTeacherComment() teacherCommentUpdated 由 isCommentUpdate 控制（代理 sanity check）', async () => {
    // ⚠️  標題已從「STEP 1 不洗 STEP 5」更正（2026-06-29），因原描述與現行行為不符。
    //
    // 現行行為（commentChanged 守衛 + spread 條件寫入）：
    //   ‧ 清空評語（oldComment 非空 → comment=""）→ commentChanged=true
    //     → 寫入 teacherCommentUpdated=false → State 4（📖）退回 State 3（✅）
    //   這是語意合理、刻意接受的邊界案例（評語消失後「已更新閱讀」旗標失去意義），
    //   已記錄於 AI_CONTEXT.md「已知低優先邊界案例」。
    //
    // 此測試只確認「teacherCommentUpdated 由 isCommentUpdate 控制，非硬寫 false」，
    // 作為防止完全移除條件邏輯的最低防線。
    // 若要驗證「評語未改不重新觸發未讀旗標」，請看 T-SEC-23。
    const result = await page.evaluate(() => {
      const fnStr = (typeof saveTeacherComment === 'function') ? saveTeacherComment.toString() : '';
      if (!fnStr) return { skip: true };

      // 整個函式完全不寫 teacherCommentUpdated：靠 spread 排除，也是正確的
      const neverWritesUpdated = !fnStr.includes('teacherCommentUpdated');
      if (neverWritesUpdated) return { skip: false, safe: true, reason: 'teacherCommentUpdated 完全不出現在 saveTeacherComment，靠條件式 spread 排除' };

      // 若有寫 teacherCommentUpdated，確認是由 isCommentUpdate 控制（而非硬寫 false）
      const hasIsCommentUpdate = fnStr.includes('isCommentUpdate');

      if (hasIsCommentUpdate) return { skip: false, safe: true, reason: 'isCommentUpdate 旗標存在，teacherCommentUpdated 受條件控制' };

      // 最後防線：若有寫 teacherCommentUpdated 但沒有 isCommentUpdate，
      // 只接受「空評語分支完全不更新 teacherCommentUpdated」的情況
      // （此時需要 updateMask 排除，無法純靠靜態分析確認，給予警告）
      return {
        skip: false,
        safe: false,
        reason: 'saveTeacherComment() 有寫 teacherCommentUpdated 但找不到 isCommentUpdate 保護，' +
                '空評語審閱路徑可能把 teacherCommentUpdated 強制設為 false，' +
                '導致 State 4（📖 評語已閱讀）在老師重新審閱後意外消失'
      };
    });
    if (result.skip) return;
    if (!result.safe) throw new Error(result.reason);
  });


  await test('T-SEC-23 saveTeacherComment() 評語未改時 teacherCommentUnread 不重新觸發（State 3→2 防護）', async () => {
    // 修正「老師只讀取回覆後直接儲存」導致學生誤看到 🟠 的問題。
    // 正確做法：teacherCommentUnread 與 teacherCommentUpdated 只在
    // commentChanged=true（評語內容真正改變）時才寫入 updateDoc payload；
    // 未改時兩欄均不出現在 payload，Firestore 原值不受影響。
    const result = await page.evaluate(() => {
      const fnStr = (typeof saveTeacherComment === 'function') ? saveTeacherComment.toString() : '';
      if (!fnStr) return { skip: true };

      // 特徵 1：commentChanged 變數存在
      const hasCommentChanged = fnStr.includes('commentChanged');

      // 特徵 2：teacherCommentUnread 的寫入受 commentChanged 控制
      //   spread 寫法範例：...(commentChanged ? { teacherCommentUnread: ... } : {})
      const unreadGatedByChanged =
        /commentChanged\s*\?[\s\S]{0,200}teacherCommentUnread/.test(fnStr) ||
        /if\s*\(\s*commentChanged\s*\)[\s\S]{0,200}teacherCommentUnread/.test(fnStr);

      // 特徵 3：teacherCommentUpdated 的寫入也受 commentChanged 控制（同一區塊）
      const updatedGatedByChanged =
        /commentChanged\s*\?[\s\S]{0,400}teacherCommentUpdated/.test(fnStr) ||
        /if\s*\(\s*commentChanged\s*\)[\s\S]{0,400}teacherCommentUpdated/.test(fnStr);

      return { skip: false, hasCommentChanged, unreadGatedByChanged, updatedGatedByChanged };
    });
    if (result.skip) return;
    if (!result.hasCommentChanged)
      throw new Error(
        'saveTeacherComment() 找不到 commentChanged，' +
        '評語未改時仍會重新觸發 teacherCommentUnread，State 3→2 誤轉換未修正'
      );
    if (!result.unreadGatedByChanged)
      throw new Error(
        'teacherCommentUnread 的寫入未受 commentChanged 控制，' +
        '老師只讀取回覆後直接儲存，學生 badge 仍會被錯誤推到 🟠 State 2'
      );
    if (!result.updatedGatedByChanged)
      throw new Error(
        'teacherCommentUpdated 的寫入未受 commentChanged 控制，' +
        '評語未改時仍可能誤改此旗標，造成 State 2→1 或 State 4→3 退化'
      );
  });

  await test('T-SEC-30 saveTeacherComment() teacherCommentContentAt 只在評語內容真正改變時才寫入（與 teacherCommentUnread／teacherCommentUpdated 同一個 commentChanged 條件區塊）', async () => {
    // 2026-07-07 新增，填補文件自己記錄的測試缺口：teacherCommentContentAt 是
    // 2026-07-06 新增的欄位（供 notify-service/send-push-notifications.js 的
    // checkComments() 判斷評語是否已推播過用），寫入邏輯理應沿用既有
    // commentChanged 守衛（跟 teacherCommentUnread／teacherCommentUpdated 同一個
    // spread 條件區塊），但 T-SEC-20／T-SEC-23 這兩條原本測 commentChanged 的測試
    // 新增當下沒有同步擴充涵蓋這第三個欄位——本測試補上，理由與 T-SEC-23 完全對稱：
    // 若 teacherCommentContentAt 沒被 commentChanged 守衛住，老師只讀取學生回覆、
    // 評語文字沒改就按儲存，仍會把這個時間戳更新成現在，讓 notify-service 誤判為
    // 「內容真的變了」而重複推播一則學生早就看過的評語。
    //
    // 寫法說明：第一版原本用固定字元數視窗（比照 T-SEC-23 的 200/400 字元），但實際
    // 對照 teacher.html 跑過才發現 teacherCommentUpdated 跟 teacherCommentContentAt
    // 之間夾了一大段解釋性註解（說明為何不能沿用 reviewedAt 判斷），距離達 644 字元，
    // 640 字元視窗會誤判退化（測試本身錯，不是程式碼錯）。改用「抓出
    // commentChanged ? { ... } : {}) 這個 ternary/spread 區塊本身的起訖括號」再檢查
    // 欄位是否落在區塊內，不受區塊內註解長度影響，比固定字元視窗更貼近實際程式碼結構。
    const result = await page.evaluate(() => {
      const fnStr = (typeof saveTeacherComment === 'function') ? saveTeacherComment.toString() : '';
      if (!fnStr) return { skip: true };

      const hasContentAt = fnStr.includes('teacherCommentContentAt');
      if (!hasContentAt) return { skip: false, hasContentAt: false };

      const hasCommentChanged = fnStr.includes('commentChanged');

      // 抓出 `commentChanged ? { ... } : {})` 這個條件 spread 區塊本身，
      // 不論裡面註解多長都能正確涵蓋。
      const openIdx = fnStr.indexOf('commentChanged ? {');
      const closeIdx = openIdx >= 0 ? fnStr.indexOf('} : {})', openIdx) : -1;
      const block = (openIdx >= 0 && closeIdx > openIdx) ? fnStr.slice(openIdx, closeIdx) : '';

      const contentAtGatedByChanged = block.includes('teacherCommentContentAt');
      const unreadGatedByChanged = block.includes('teacherCommentUnread');
      const updatedGatedByChanged = block.includes('teacherCommentUpdated');

      return {
        skip: false,
        hasContentAt: true,
        hasCommentChanged,
        blockFound: !!block,
        contentAtGatedByChanged,
        unreadGatedByChanged,
        updatedGatedByChanged,
      };
    });
    if (result.skip) return;
    if (!result.hasContentAt)
      throw new Error(
        'saveTeacherComment() 找不到 teacherCommentContentAt，' +
        '推播通知服務（send-push-notifications.js 的 checkComments()）無法判斷評語是否已推播過'
      );
    if (!result.hasCommentChanged)
      throw new Error(
        'saveTeacherComment() 有 teacherCommentContentAt 但找不到 commentChanged，' +
        '無法確認這個時間戳是否只在內容真正改變時才更新'
      );
    if (!result.blockFound)
      throw new Error(
        '找不到 `commentChanged ? { ... } : {})` 這個條件 spread 區塊本身（寫法可能已改變），' +
        '無法確認 teacherCommentContentAt 是否仍落在同一個守衛範圍內，需要重新設計此測試'
      );
    if (!result.contentAtGatedByChanged)
      throw new Error(
        'teacherCommentContentAt 不在 commentChanged 條件 spread 區塊內，' +
        '老師只讀取回覆、評語文字沒改就按儲存，仍會把這個時間戳更新成現在，' +
        '導致 notify-service 誤判為內容真的改變而對同一則評語重複推播'
      );
    if (!result.unreadGatedByChanged || !result.updatedGatedByChanged)
      throw new Error(
        'teacherCommentUnread／teacherCommentUpdated 不在同一個 commentChanged 區塊內，' +
        '這條測試賴以判斷「三個欄位共用同一守衛」的前提被破壞，T-SEC-23 的既有覆蓋可能也已失效'
      );
  });

  await test('T-SEC-31 initPushNotifications() 關鍵特徵：相對路徑註冊 SW、寫入路徑對應 rule.txt、userAgent 截斷、fire-and-forget 不擋登入', async () => {
    // 2026-07-07 新增。上一輪（teacher_test.js v19 header）記錄這個函式「沒看過實際
    // 內容，照文件摘要猜寫測試風險太高，故意先不補」；現在已經拿到 teacher.html
    // 實際內容，逐項對照真正的原始碼設計以下檢查，不是憑空假設介面形狀。
    //
    // 五項檢查對應五個真實存在、各自有明確理由的退化風險：
    //   1. navigator.serviceWorker.register('./fcm-sw.js', ...) 必須用相對路徑——
    //      函式內的註解本身就說明這是 2026-07 的真實 bug 修正：這個站是 GitHub Pages
    //      的 project page（網址帶 /internship-journal/ 子路徑），用開頭帶斜線的絕對
    //      路徑 '/fcm-sw.js' 會讓瀏覽器去抓網域最上層、實際上 404，這裡若被改回絕對
    //      路徑，推播會在所有裝置上悄悄失效但不會報錯（try/catch 吞掉），很難察覺。
    //   2. Firestore 寫入路徑 doc(db, 'admins', currentUser.uid, 'fcmTokens', token)
    //      必須用 currentUser.uid——這條路徑要能通過 rule.txt 的
    //      adminId==request.auth.uid 檢查，若改成其他值（例如 email 字串），
    //      正常情況下仍可能因為 adminId==emailKey() 這個 OR 分支而僥倖通過，但一旦
    //      未來 emailKey() 邏輯有變動，兩者可能不再等價，鎖住目前實際使用的 uid 寫法。
    //   3. userAgent 欄位必須截斷至 200 字（.slice(0, 200)）——對應 AI_CONTEXT.md
    //      「Firestore 資料結構」章節記載的 fcmTokens 文件 schema，若移除截斷，
    //      理論上可以寫入任意長度字串進這個公開集合。
    //   4. try/catch 的 catch 區塊不能重新 throw——呼叫端 enterApp() 註解明確寫著
    //      「fire-and-forget，失敗不擋登入」，若 catch 區塊被改成 rethrow，
    //      推播初始化失敗會變成未捕捉例外，可能連帶讓 enterApp() 後續邏輯中斷。
    //   5. enterApp() 呼叫 initPushNotifications() 時不能加 await——同一個
    //      fire-and-forget 設計意圖的另一半，若被改成 await，使用者登入流程會被
    //      這整個推播註冊流程（含瀏覽器跳出通知權限詢問視窗）卡住。
    const result = await page.evaluate(() => {
      const fnStr = (typeof initPushNotifications === 'function') ? initPushNotifications.toString() : '';
      const enterAppStr = (typeof enterApp === 'function') ? enterApp.toString() : '';
      if (!fnStr || !enterAppStr) return { skip: true };

      const relativeSwPath = /navigator\.serviceWorker\.register\(\s*['"]\.\/fcm-sw\.js['"]/.test(fnStr);
      const correctFsPath = /doc\(\s*db\s*,\s*['"]admins['"]\s*,\s*currentUser\.uid\s*,\s*['"]fcmTokens['"]/.test(fnStr);
      const userAgentTruncated = /userAgent\s*:\s*\([^)]*\)\.slice\(\s*0\s*,\s*200\s*\)/.test(fnStr);

      const catchIdx = fnStr.lastIndexOf('} catch');
      const catchBlock = catchIdx >= 0 ? fnStr.slice(catchIdx) : '';
      const catchDoesNotRethrow = !!catchBlock && !catchBlock.includes('throw');

      const hasAwaitedCall = /await\s+initPushNotifications\(\)/.test(enterAppStr);
      const hasBareCall = enterAppStr.includes('initPushNotifications();') || enterAppStr.includes('initPushNotifications() ;');

      return {
        skip: false,
        relativeSwPath,
        correctFsPath,
        userAgentTruncated,
        catchFound: !!catchBlock,
        catchDoesNotRethrow,
        hasAwaitedCall,
        hasBareCall,
      };
    });
    if (result.skip) return;
    if (!result.relativeSwPath)
      throw new Error(
        'initPushNotifications() 沒有用相對路徑 register(\'./fcm-sw.js\')——' +
        '若被改回絕對路徑 /fcm-sw.js，GitHub Pages project page 子路徑下會 404，' +
        '推播會悄悄失效（try/catch 吞掉錯誤，畫面上完全看不出來）'
      );
    if (!result.correctFsPath)
      throw new Error(
        'initPushNotifications() 的 Firestore 寫入路徑不是 doc(db, \'admins\', currentUser.uid, \'fcmTokens\', token)，' +
        '可能無法通過 rule.txt 的 adminId==request.auth.uid 檢查'
      );
    if (!result.userAgentTruncated)
      throw new Error(
        'initPushNotifications() 的 userAgent 欄位未截斷至 200 字（.slice(0, 200)），' +
        '違反 fcmTokens 文件的既定 schema'
      );
    if (!result.catchFound || !result.catchDoesNotRethrow)
      throw new Error(
        'initPushNotifications() 的 catch 區塊會重新 throw（或找不到 catch 區塊），' +
        '違反「fire-and-forget，失敗不擋登入」的設計意圖，enterApp() 可能因此被中斷'
      );
    if (result.hasAwaitedCall)
      throw new Error(
        'enterApp() 用 await 呼叫 initPushNotifications()，' +
        '登入流程會被整個推播註冊流程（含瀏覽器通知權限詢問視窗）卡住，違反 fire-and-forget 設計'
      );
    if (!result.hasBareCall)
      throw new Error(
        'enterApp() 找不到不帶 await 的 initPushNotifications() 呼叫，呼叫方式可能已改變，需要重新確認此測試'
      );
  });


  await test('T-SEC-24 saveTeacherComment() oldComment 改為送出前 getDoc() 現查伺服器當下值（多裝置/多分頁競態防護）', async () => {
    // 2026-07-11 改版。原始版本（2026-06-29）驗證的是 _openCommentModalWithUid()
    // 在設定 _currentCommentJournal.oldComment 前有 seatNo/semester/month 三重身份比對，
    // 防的是「同一分頁快速切換不同月記」時，較早完成的 getDoc .then() 把錯誤月記的舊評語
    // 誤設成 oldComment。
    //
    // saveTeacherComment() 本身這次同日改版（比照 student.html saveStudentReply() 同款
    // 修法，兩者是同一類「快取值可能過期」問題）：oldComment 不再讀
    // _currentCommentJournal.oldComment 這份 Modal 開啟當下的快照，改成送出前
    // await getDoc(ref) 現查伺服器當下的 teacherComment——這個新機制本身就比舊的三重
    // 身份比對更徹底：不只防「同分頁快速切換月記」，還一併防「Modal 開著的這段期間，
    // 同一份月記被另一台裝置/分頁的老師改過評語」這種舊機制完全防不到的多裝置/多分頁
    // 競態。_openCommentModalWithUid() 原本設定 oldComment 的兩處程式碼（.then() 三重
    // 身份比對＋.catch() 空字串保底）因此變成沒有任何函式會讀取的死碼，已同步移除
    // （見 T-SEC-32），本測試同步改為驗證新機制，不再驗證已被移除的舊死碼特徵。
    const result = await page.evaluate(() => {
      const fnStr = (typeof saveTeacherComment === 'function') ? saveTeacherComment.toString() : '';
      if (!fnStr) return { skip: true };

      // 錨定實際的呼叫/賦值語法（而非寬鬆字串搜尋），避免像 T-SEC-30／student_test.js
      // S-SEC-29 那樣被解釋性註解本身提到的字詞誤判——這個函式內部就有大段說明
      // 「當初為什麼從 Modal 快照改成送出前現查」的註解，寬鬆搜尋容易命中註解文字本身
      // 而非真正的程式行為。
      const readsOldFromFreshDoc =
        /await\s+getDoc\s*\(/.test(fnStr) &&
        /const\s+oldComment\s*=\s*\(\s*freshSnap/.test(fnStr);

      // 確認舊的 Modal 快照讀取方式真的不在了，不是新舊兩套邏輯並存。
      // ⚠️ 不能用寬鬆的 fnStr.includes('_currentCommentJournal.oldComment') 或單純
      // .test()——這個函式上方就有大段解釋性註解會提到這個字串本身（說明「當初為什麼
      // 從這裡改掉」），寬鬆搜尋會命中註解文字，變成本測試自己也踩進 T-SEC-30／
      // S-SEC-29 已經記錄過的「regex 命中解釋性註解」陷阱。改為錨定實際的指派
      // （= 但排除 ==/===）或讀取（??）語法，只有真的被當成程式碼使用才會命中。
      const stillReadsStaleCache = /_currentCommentJournal\.oldComment\s*(?:=(?!=)|\?\?)/.test(fnStr);

      return { skip: false, readsOldFromFreshDoc, stillReadsStaleCache };
    });

    if (result.skip) return;
    if (!result.readsOldFromFreshDoc)
      throw new Error(
        'saveTeacherComment() 找不到「送出前 await getDoc(ref) 現查伺服器當下 teacherComment」' +
        '的邏輯（應同時看得到 getDoc(...) 呼叫與 const oldComment = (freshSnap... 賦值），' +
        '舊評語值可能又改回讀 Modal 開啟當下的快照（_currentCommentJournal.oldComment）——' +
        '多裝置/多分頁情境下這份快照可能落後伺服器真實值，會讓 commentChanged／' +
        'isCommentUpdate 算錯，寫入錯誤的 teacherCommentUnread／teacherCommentUpdated'
      );
    if (result.stillReadsStaleCache)
      throw new Error(
        'saveTeacherComment() 仍讀取 _currentCommentJournal.oldComment，' +
        '新舊兩套「取得舊評語值」的邏輯可能並存——若是刻意保留的 fallback，' +
        '請更新本測試的預期行為並在程式碼與此處都補上說明理由'
      );
  });

  await test('T-SEC-32 _openCommentModalWithUid() 不再殘留 oldComment 快取死碼（2026-07-11 清理確認）', async () => {
    // 補充測試，對應上方 T-SEC-24 改版：確認 _openCommentModalWithUid() 內原本專門
    // 為了保護 _currentCommentJournal.oldComment 快取而寫的三重身份比對（.then() 分支）
    // 與空字串保底（.catch() 分支）已經一併移除，不是只改了 saveTeacherComment() 卻
    // 留下一段已經沒有任何函式會讀取、卻長得像還在運作的保護機制的死碼——這類「看起來
    // 像防護、實際上什麼都防不到」的殘留碼，比乾脆沒有防護更容易誤導未來的維護者
    // （會誤以為 oldComment 的競態保護是靠這裡的身份比對在做，實際上早已不是）。
    const result = await page.evaluate(() => {
      const fnStr = (typeof _openCommentModalWithUid === 'function')
        ? _openCommentModalWithUid.toString() : '';
      if (!fnStr) return { skip: true };
      // 同 T-SEC-24 的理由：這個函式上方也有解釋性註解會提到
      // _currentCommentJournal.oldComment 字串本身，不能用寬鬆搜尋，
      // 錨定實際的指派語法（= 但排除 ==/===）才算真的還在用。
      const hasDeadCache = /_currentCommentJournal\.oldComment\s*=(?!=)/.test(fnStr);
      return { skip: false, hasDeadCache };
    });
    if (result.skip) return;
    if (result.hasDeadCache)
      throw new Error(
        '_openCommentModalWithUid() 仍設定 _currentCommentJournal.oldComment，' +
        '但 saveTeacherComment() 已經不讀這個欄位了（見 T-SEC-24）——若是刻意保留供未來' +
        '其他用途，請在程式碼與本測試都補上說明；若只是忘記清理，請移除'
      );
  });

  await test('T-SEC-25 executeBatchReview() 批次審閱同時清除學生回覆未讀旗標（studentReplyUnread: false）', async () => {
    // 2026-06-30 補修的回歸測試。
    // 原本 executeBatchReview() 的 updateDoc 只寫：
    //   { teacherReviewed: true, reviewedAt: now }
    // 未包含 studentReplyUnread: false，造成以下問題：
    //   若月記已有學生回覆（studentReplyUnread=true），批次審閱完成後
    //   老師主頁「學生有新回覆」紅點數字永遠不歸零；
    //   老師必須逐一手動開啟評語 Modal 才能清除，批次功能形同失效。
    // 修正：補上 studentReplyUnread: false，與 saveTeacherComment() 行為一致
    //   （saveTeacherComment() 每次儲存評語都會把 studentReplyUnread 一併設為 false，
    //   標記學生回覆已讀，不論這次是否真的寫了新評語）。
    const result = await page.evaluate(() => {
      const fnStr = (typeof executeBatchReview === 'function')
        ? executeBatchReview.toString() : '';
      if (!fnStr) return { skip: true };

      const hasStudentReplyUnread =
        fnStr.includes('studentReplyUnread: false') ||
        fnStr.includes('studentReplyUnread:false');

      return { skip: false, hasStudentReplyUnread };
    });

    if (result.skip) return;
    if (!result.hasStudentReplyUnread)
      throw new Error(
        'executeBatchReview() 的 updateDoc 缺少 studentReplyUnread: false，' +
        '批次審閱後「學生有新回覆」紅點數字不會歸零，' +
        '老師須逐一開評語 Modal 才能清除，使批次功能失去效用'
      );
  });

  await test('T-SEC-26 exportAllStatsExcel() Excel 公式注入防護（sanitizeExcelCell() 套用於工作地址／師傅姓名）', async () => {
    // 2026-06-30 新增。
    // locationWs「工作地址」(entries[].address) 與 salaryWs「師傅/學長姐」(j.mentor)
    // 兩個欄位皆為學生在 student.html 自由輸入的文字，原本未經任何處理直接寫入
    // XLSX.utils.json_to_sheet() 產生的儲存格。若學生填入以 =／+／-／@ 開頭的字串
    // （例如 =HYPERLINK("http://evil.com","點我")），部分 Excel 版本（尤其舊版、
    // 或匯出檔被二次轉存成 CSV 後再開啟）有機率將其當成公式執行
    // （OWASP「CSV/Excel 公式注入」）。
    //
    // 驗證三項特徵：
    //   1. sanitizeExcelCell() 函式本體存在，且邏輯正確（開頭為 =/+/-/@ 時補前置單引號）
    //   2. locationRows 的「工作地址」欄位有呼叫 sanitizeExcelCell()
    //   3. salaryRows 的「師傅/學長姐」欄位有呼叫 sanitizeExcelCell()
    const result = await page.evaluate(() => {
      if (typeof sanitizeExcelCell !== 'function') return { missingFn: true };

      // 邏輯正確性：攻擊樣態應被加前置單引號，一般文字不受影響
      const logicOk =
        sanitizeExcelCell('=HYPERLINK("x","y")').startsWith("'=") &&
        sanitizeExcelCell('+1+1').startsWith("'+") &&
        sanitizeExcelCell('-9999').startsWith("'-") &&
        sanitizeExcelCell('@SUM(A1)').startsWith("'@") &&
        sanitizeExcelCell('403臺中市西區三民路一段199號') === '403臺中市西區三民路一段199號' &&
        sanitizeExcelCell('王師傅') === '王師傅' &&
        sanitizeExcelCell('') === '' &&
        sanitizeExcelCell(null) === '' &&
        sanitizeExcelCell(undefined) === '';

      const fnStr = (typeof exportAllStatsExcel === 'function')
        ? exportAllStatsExcel.toString() : '';

      const addressCalled = /工作地址\s*:\s*sanitizeExcelCell\(/.test(fnStr);
      const mentorCalled  = /['"]?師傅\/學長姐['"]?\s*:\s*sanitizeExcelCell\(/.test(fnStr);

      return { missingFn: false, logicOk, addressCalled, mentorCalled, hasExportFn: !!fnStr };
    });

    if (result.missingFn)
      throw new Error('sanitizeExcelCell() 函式不存在，Excel 公式注入防護已遺失');
    if (!result.logicOk)
      throw new Error('sanitizeExcelCell() 邏輯不正確（攻擊樣態未加前置單引號，或一般文字被誤改）');
    if (!result.hasExportFn) return; // exportAllStatsExcel 未定義於全域作用域時略過字串比對
    if (!result.addressCalled)
      throw new Error('locationRows 的「工作地址」欄位未呼叫 sanitizeExcelCell()，Excel 公式注入防護退化');
    if (!result.mentorCalled)
      throw new Error('salaryRows 的「師傅/學長姐」欄位未呼叫 sanitizeExcelCell()，Excel 公式注入防護退化');
  });

  await test('T-SEC-27 exportAllStatsExcel() distance/type 兩欄位 Excel 公式注入防護（補齊 T-SEC-26 未涵蓋範圍）', async () => {
    // 2026-07-01（第二次）新增。
    // T-SEC-26（2026-06-30）只驗證了 entries[].address／j.mentor 兩欄位，但外部稽核
    // 複查指出根本原因（rule.txt 對 entries[] 陣列元素完全沒有型別/格式驗證，
    // Firestore Rules 無法對變動長度陣列逐項驗證）並未處理，entries[].distance／
    // entries[].type 兩欄位若透過直接 API 呼叫繞過 UI 前端限制（distance 正常靠
    // parseFloat()＋isNaN()；type 正常是 WORK_TYPES 固定選項或被 /^其他（.*）$/
    // 收斂成 '其他'），同樣能寫入任意字串。
    //
    // 修法與 address/mentor 不同：
    //   - distance 語意上是數字欄位，改用 Number() 強制轉型而非字串跳脫——任何
    //     非數字字串（含攻擊字串）轉型失敗變 NaN 即清空，寫入 Excel 時型別必為
    //     number 或空字串，從根源杜絕字串型公式注入（數字型別儲存格 SheetJS 標
    //     為 'n'，不管數值多少都不可能被解讀成公式，只有字串型別才有這個風險）。
    //   - type 語意是文字且會變成 companyWorktypeRows 的欄位標題（header），
    //     套用既有 sanitizeExcelCell()，與 address/mentor 一致。
    //
    // 驗證四項特徵：
    //   1. distance 賦值前有做 Number() 轉型（非直接沿用原始值）
    //   2. distance 賦值有用 Number.isFinite() 判斷（非數字才清空為空字串）
    //   3. distance 賦值前有明確排除 null/undefined/空字串（防止 Number(null)===0
    //      被 isFinite() 誤判為合法「距離0」，這是修正過程中發現的真實迴歸——
    //      未填距離的合法初始值 null 若被直接 Number() 轉型，會誤顯示成「距離0km」）
    //   4. companyWorktypeMap 的 type 賦值有呼叫 sanitizeExcelCell()
    const result = await page.evaluate(() => {
      const fnStr = (typeof exportAllStatsExcel === 'function')
        ? exportAllStatsExcel.toString() : '';
      if (!fnStr) return { skip: true };

      const distanceUsesNumber       = /Number\(\s*(distRaw|e\.distance)\s*\)/.test(fnStr);
      const distanceUsesFiniteCheck  = /Number\.isFinite\(\s*distNum\s*\)/.test(fnStr);
      const distanceGuardsNullFirst  = /distRaw\s*===\s*null/.test(fnStr) ||
                                        /e\.distance\s*===\s*null/.test(fnStr);
      const typeUsesSanitize         = /const\s+type\s*=\s*sanitizeExcelCell\(/.test(fnStr);

      return {
        skip: false,
        distanceUsesNumber,
        distanceUsesFiniteCheck,
        distanceGuardsNullFirst,
        typeUsesSanitize,
      };
    });

    if (result.skip) return;
    if (!result.distanceUsesNumber)
      throw new Error('locationRows 的「距學校(km)」欄位未對 e.distance 做 Number() 轉型，Excel 公式注入防護退化');
    if (!result.distanceUsesFiniteCheck)
      throw new Error('locationRows 的「距學校(km)」欄位未用 Number.isFinite() 判斷，非數字攻擊字串可能仍原樣寫入');
    if (!result.distanceGuardsNullFirst)
      throw new Error(
        '「距學校(km)」欄位未在 Number() 轉型前明確排除 null/undefined，' +
        '會讓「未填距離」的合法 null 值被 Number(null)===0 誤判成「距離0km」（真實迴歸，2026-07-01 曾發生過）'
      );
    if (!result.typeUsesSanitize)
      throw new Error('companyWorktypeMap 的 type 賦值未呼叫 sanitizeExcelCell()，「各公司工作類型」工作表欄位標題的 Excel 公式注入防護退化');
  });

  await test('T-SEC-28 exportAllStatsExcel() 姓名/公司/日期/月份/學期/繳交時間/最後更新 Excel 公式注入防護（收斂 T-SEC-26/27 之後第三輪）', async () => {
    // 2026-07-01（第三次，含後續補漏）新增。
    // T-SEC-26 只驗證了 entries[].address／j.mentor，T-SEC-27 只驗證了
    // entries[].distance／entries[].type，但同一個函式裡至少還有下列同根因
    // （rule.txt 對 entries[] 陣列與月記頂層欄位皆無型別驗證，技術使用者可
    // 直接 API 呼叫繞過 UI 前端限制寫入任意字串）卻未處理的欄位：
    //   - locationRows：姓名（s.name || j.studentName fallback）、公司
    //     （s.company || j.company fallback，跟姓名同一種 fallback 模式）、
    //     日期（entries[].date）
    //   - salaryRows：姓名、公司（同上兩種 fallback）、月份（j.month）
    //   - salaryAlertRows「薪資缺漏」：姓名、公司（同上兩種 fallback）、說明
    //     （內嵌 j.semester + j.month，j.semester 直接在字串開頭無任何前置字元，
    //     是所有實例裡風險最直接的一處）
    //   - journalListRows：姓名（同上 fallback，此陣列無「公司」欄位）、學期
    //     （.replace('-1',...).replace('-2',...) 只替換兩個固定子字串，非預期格式
    //     的攻擊字串完全不會命中、原樣通過）、月份、繳交時間、最後更新
    //     （皆為 .slice(0,10) 截字串，只截長度不動起始字元）
    //
    // 驗證 8 項特徵（涵蓋 4 個陣列共 14 個欄位實例，「姓名」「公司」「月份」各自
    // 重複出現多次，用出現次數而非單純存在與否驗證，避免漏改其中一處仍誤判通過）：
    //   1. 「姓名」欄位呼叫 sanitizeExcelCell() 的次數 = 4（locationRows/salaryRows/
    //      salaryAlertRows/journalListRows 各一次）
    //   2. 「公司」欄位呼叫 sanitizeExcelCell() 的次數 = 3（locationRows/salaryRows/
    //      salaryAlertRows 各一次；journalListRows 無此欄位）
    //   3. locationRows「日期」欄位呼叫 sanitizeExcelCell()
    //   4. 「月份」欄位呼叫 sanitizeExcelCell() 的次數 = 2（salaryRows/journalListRows）
    //   5. salaryAlertRows「說明」欄位呼叫 sanitizeExcelCell()
    //   6. journalListRows「學期」欄位呼叫 sanitizeExcelCell()
    //   7. journalListRows「繳交時間」欄位呼叫 sanitizeExcelCell()
    //   8. journalListRows「最後更新」欄位呼叫 sanitizeExcelCell()
    const result = await page.evaluate(() => {
      const fnStr = (typeof exportAllStatsExcel === 'function')
        ? exportAllStatsExcel.toString() : '';
      if (!fnStr) return { skip: true };

      const nameCalledCount = (fnStr.match(/姓名\s*:\s*sanitizeExcelCell\(/g) || []).length;
      const companyCalledCount = (fnStr.match(/公司\s*:\s*sanitizeExcelCell\(/g) || []).length;
      const dateCalled = /日期\s*:\s*sanitizeExcelCell\(/.test(fnStr);
      const monthCalledCount = (fnStr.match(/月份\s*:\s*sanitizeExcelCell\(/g) || []).length;
      const descCalled = /說明\s*:\s*sanitizeExcelCell\(/.test(fnStr);
      const semesterCalled = /學期\s*:\s*sanitizeExcelCell\(/.test(fnStr);
      const submittedAtCalled = /繳交時間\s*:\s*sanitizeExcelCell\(/.test(fnStr);
      const updatedAtCalled = /最後更新\s*:\s*sanitizeExcelCell\(/.test(fnStr);

      return {
        skip: false,
        nameCalledCount,
        companyCalledCount,
        dateCalled,
        monthCalledCount,
        descCalled,
        semesterCalled,
        submittedAtCalled,
        updatedAtCalled,
      };
    });

    if (result.skip) return;
    if (result.nameCalledCount < 4)
      throw new Error(`「姓名」欄位呼叫 sanitizeExcelCell() 的次數只有 ${result.nameCalledCount}（應為 4：locationRows/salaryRows/salaryAlertRows/journalListRows），至少一處 studentName fallback 的 Excel 公式注入防護退化`);
    if (result.companyCalledCount < 3)
      throw new Error(`「公司」欄位呼叫 sanitizeExcelCell() 的次數只有 ${result.companyCalledCount}（應為 3：locationRows/salaryRows/salaryAlertRows），至少一處 j.company fallback 的 Excel 公式注入防護退化`);
    if (!result.dateCalled)
      throw new Error('locationRows 的「日期」欄位未呼叫 sanitizeExcelCell()，entries[].date 的 Excel 公式注入防護退化');
    if (result.monthCalledCount < 2)
      throw new Error(`「月份」欄位呼叫 sanitizeExcelCell() 的次數只有 ${result.monthCalledCount}（應為 2：salaryRows/journalListRows），至少一處 j.month 的 Excel 公式注入防護退化`);
    if (!result.descCalled)
      throw new Error('salaryAlertRows「薪資缺漏」的「說明」欄位未呼叫 sanitizeExcelCell()，內嵌的 j.semester 開頭無任何前置字元，Excel 公式注入防護退化');
    if (!result.semesterCalled)
      throw new Error('journalListRows 的「學期」欄位未呼叫 sanitizeExcelCell()，非預期格式的 j.semester（.replace() 不命中時原樣通過）Excel 公式注入防護退化');
    if (!result.submittedAtCalled)
      throw new Error('journalListRows 的「繳交時間」欄位未呼叫 sanitizeExcelCell()，j.submittedAt 的 Excel 公式注入防護退化');
    if (!result.updatedAtCalled)
      throw new Error('journalListRows 的「最後更新」欄位未呼叫 sanitizeExcelCell()，j.updatedAt 的 Excel 公式注入防護退化');
  });

  await test('T-SEC-29 loadRosterStudentsForSemesters() 根源防護 + submitAoA/stuSalaryRows/companyRows2/companyWorktypeRows/salaryAlertRows(低於/高於平均/公司內部落差)/salarySummaryRows Excel 公式注入防護（第四輪，根因與 T-SEC-26/27/28 相同但透過 studentMap 間接繼承）', async () => {
    // 2026-07-02 新增。
    // 背景：T-SEC-26/27/28 三輪的 sanitizeExcelCell() 防護，判斷基礎都是「studentMap
    // 裡的姓名/公司資料來自老師端名冊，信任邊界跟學生自由輸入不同」。但
    // loadRosterStudentsForSemesters() 在某學期完全沒有存過名冊快照時
    // （roster.length === 0，常見於較舊的封存學期），會直接從月記反推出一份
    // 「名冊」：bySeat[seatNo] = normalizeRosterStudent({ name: j.studentName || '',
    // company: j.company || '' }, sem) —— 這代表 studentMap 這時候的 name/company
    // 本質上還是學生自己填的原始欄位，只是繞了一手，前三輪「來自名冊、安全」的假設
    // 在這個分支下不成立。凡是透過 studentMap 取值、卻沒有各自補上 sanitizeExcelCell()
    // 的下游，全部間接繼承了這個洞。
    //
    // 修法分兩層：① 根源——loadRosterStudentsForSemesters() 的 fallback 重建處直接
    // 對 name/company 套 sanitizeExcelCell()，讓所有透過 students/studentMap 取值的
    // 下游（含未來新增的統計/匯出功能）自動繼承防護；② 個別輸出點——即使根源修了，
    // 仍在下列每個實際寫入 Excel 儲存格的地方各自補上 sanitizeExcelCell()，
    // 做為第二層防禦（若未來根源修正被誤刪，個別輸出點仍能擋住），且對正常資料
    // 完全無副作用（sanitizeExcelCell() 只在字串開頭為 =+-@ 時才動作）：
    //   - submitAoA（工作表「繳交狀況」）：姓名
    //   - stuSalaryRows（工作表「學生薪資總覽」）：姓名、公司
    //   - companyAggMap 的 c／companyWorktypeMap 的 company：studentMap 查無此人時
    //     直接 fallback 到 j.company，是跟「studentMap 本身被污染」不同的另一種失效
    //     模式（查無資料，不是資料本身被污染），根源修正對它沒幫助，需個別補
    //   - companyRows2（工作表「各公司薪資」）／companyWorktypeRows（工作表「公司×
    //     工作類型統計」）：公司名稱（來源已在 companyAggMap/companyWorktypeMap
    //     清洗過，這裡屬於重複防護)
    //   - salaryAlertRows「低於平均20%」「高於平均30%」「公司內部落差」三種類型
    //     （T-SEC-28 只補了「薪資缺漏」一種，這輪補齊剩下三種）
    //   - salarySummaryRows「最高/最低平均學生」「最高/最低平均公司」四行內容
    //     （前兩行實務上有 seatNo 前綴意外擋住，跟「月」字尾同一種巧合保護、
    //     不該依賴；後兩行公司名稱排在字串開頭，完全沒有任何遮擋）
    const result = await page.evaluate(() => {
      const rosterFnStr = (typeof loadRosterStudentsForSemesters === 'function')
        ? loadRosterStudentsForSemesters.toString() : '';
      const exportFnStr = (typeof exportAllStatsExcel === 'function')
        ? exportAllStatsExcel.toString() : '';
      if (!rosterFnStr || !exportFnStr) return { skip: true };

      const rosterFallbackProtected =
        /name\s*:\s*sanitizeExcelCell\(\s*j\.studentName/.test(rosterFnStr) &&
        /company\s*:\s*sanitizeExcelCell\(\s*j\.company/.test(rosterFnStr);

      const submitAoaCalled = /sanitizeExcelCell\(s\.name \|\| ''\)/.test(exportFnStr);
      const stuSalaryCompanyCalled = /sanitizeExcelCell\(s\.company \|\| ''\)/.test(exportFnStr);
      // s.name || '' 應出現在 submitAoA 與 stuSalaryRows 兩處，共 2 次
      const nameOrEmptyCount = (exportFnStr.match(/sanitizeExcelCell\(s\.name \|\| ''\)/g) || []).length;

      const companyAggMapCalled = /const c = sanitizeExcelCell\(/.test(exportFnStr);
      const companyWorktypeMapCalled = /const company = sanitizeExcelCell\(/.test(exportFnStr);
      const companyRows2Called = /公司名稱\s*:\s*sanitizeExcelCell\(name\)/.test(exportFnStr);
      const companyWorktypeRowsCalled = /公司名稱\s*:\s*sanitizeExcelCell\(company\)/.test(exportFnStr);

      // 低於平均20%／高於平均30%：姓名、公司皆為 sanitizeExcelCell(s.name)／(s.company)（無 || ''）
      const alertNameCount = (exportFnStr.match(/姓名\s*:\s*sanitizeExcelCell\(s\.name\)/g) || []).length;
      const alertCompanyCount = (exportFnStr.match(/公司\s*:\s*sanitizeExcelCell\(s\.company\)/g) || []).length;
      const gapCalled = /公司\s*:\s*sanitizeExcelCell\(c\.name\)/.test(exportFnStr);

      const summaryCalledCount = (exportFnStr.match(/內容\s*:\s*\w+\s*\?\s*sanitizeExcelCell\(`/g) || []).length;

      return {
        skip: false,
        rosterFallbackProtected,
        submitAoaCalled,
        stuSalaryCompanyCalled,
        nameOrEmptyCount,
        companyAggMapCalled,
        companyWorktypeMapCalled,
        companyRows2Called,
        companyWorktypeRowsCalled,
        alertNameCount,
        alertCompanyCount,
        gapCalled,
        summaryCalledCount,
      };
    });

    if (result.skip) return;
    if (!result.rosterFallbackProtected)
      throw new Error('loadRosterStudentsForSemesters() 的 journal fallback 重建處未對 name/company 呼叫 sanitizeExcelCell()，根源防護退化（studentMap 可能再次間接帶入未清洗的學生自由輸入）');
    if (result.nameOrEmptyCount < 2)
      throw new Error(`sanitizeExcelCell(s.name || '') 只出現 ${result.nameOrEmptyCount} 次（應為 2：submitAoA + stuSalaryRows），至少一處 Excel 公式注入防護退化`);
    if (!result.stuSalaryCompanyCalled)
      throw new Error('stuSalaryRows 的「公司」欄位未呼叫 sanitizeExcelCell()，Excel 公式注入防護退化');
    if (!result.companyAggMapCalled)
      throw new Error('companyAggMap 的 c（studentMap 查無資料時直接 fallback 到 j.company）未呼叫 sanitizeExcelCell()，Excel 公式注入防護退化');
    if (!result.companyWorktypeMapCalled)
      throw new Error('companyWorktypeMap 的 company（studentMap 查無資料時直接 fallback 到 j.company）未呼叫 sanitizeExcelCell()，Excel 公式注入防護退化');
    if (!result.companyRows2Called)
      throw new Error('companyRows2（工作表「各公司薪資」）的「公司名稱」未呼叫 sanitizeExcelCell()，Excel 公式注入防護退化');
    if (!result.companyWorktypeRowsCalled)
      throw new Error('companyWorktypeRows（工作表「公司×工作類型統計」）的「公司名稱」未呼叫 sanitizeExcelCell()，Excel 公式注入防護退化');
    if (result.alertNameCount < 2)
      throw new Error(`salaryAlertRows「低於平均20%」／「高於平均30%」的「姓名」呼叫 sanitizeExcelCell() 的次數只有 ${result.alertNameCount}（應為 2），Excel 公式注入防護退化`);
    if (result.alertCompanyCount < 2)
      throw new Error(`salaryAlertRows「低於平均20%」／「高於平均30%」的「公司」呼叫 sanitizeExcelCell() 的次數只有 ${result.alertCompanyCount}（應為 2），Excel 公式注入防護退化`);
    if (!result.gapCalled)
      throw new Error('salaryAlertRows「公司內部落差」的「公司」未呼叫 sanitizeExcelCell()，Excel 公式注入防護退化');
    if (result.summaryCalledCount < 4)
      throw new Error(`salarySummaryRows「最高/最低平均學生」「最高/最低平均公司」呼叫 sanitizeExcelCell() 的次數只有 ${result.summaryCalledCount}（應為 4），至少一行 Excel 公式注入防護退化`);
  });

  // ════════════════════════════════════════
  // T-17 / T-17B  _loginHandling 互斥旗標（2026-07-14 新增，補齊 student.html 對稱防護）
  // 背景：AI_CONTEXT.md 記載 student.html 於 2026-06-16 修過「handleRedirectResult()
  // 與 onAuthStateChanged callback 同時對 Firestore 發查詢、互相干擾，導致第一次登入
  // 必定失敗、刷新才能成功」這個競態，並列為「AI 禁止：移除 _loginHandling 旗標或
  // 破壞互斥邏輯」。但這個旗標從頭到尾只在 student.html 出現過，teacher.html 的
  // handleTeacherLoginUser()（redirect 路徑）跟 onAuthStateChanged 內嵌的登入邏輯
  // 各自獨立查 /admins/{uid}、各自呼叫 ensureAdminUidDocument()，完全沒有互斥保護。
  // 2026-07-12 的登入改版（任何裝置 popup 失敗就 fallback redirect）讓會真的走到
  // redirect 這條路的老師母體擴大（原本只有 standalone 老師會走到），這個從未修過的
  // 競態在 teacher.html 上被放大。2026-07-14 補上與 student.html 完全對稱的修法。
  // ════════════════════════════════════════

  await test('T-17 _loginHandling 互斥旗標已宣告，handleTeacherLoginUser() 所有 return 路徑均清旗標', async () => {
    // 對稱於 student_test.js 的 S-17，確認：
    // 1. _loginHandling 變數已宣告（let _loginHandling = false）
    // 2. handleTeacherLoginUser() 中，所有提前 return 的路徑（非學校信箱、非管理員）
    //    都有清旗標（_loginHandling = false）
    // 3. handleTeacherLoginUser() 正常結束路徑也有清旗標（enterApp() 前）
    // 4. handleRedirectResult() 有設旗標（_loginHandling = true）
    const result = await page.evaluate(() => {
      const scripts = Array.from(document.querySelectorAll('script:not([src])'))
        .map(s => s.textContent).join('\n');

      const hasDeclare = scripts.includes('let _loginHandling = false') ||
                         scripts.includes('let _loginHandling=false');

      const fnStr = (typeof handleTeacherLoginUser === 'function') ? handleTeacherLoginUser.toString() : '';
      if (!fnStr) return { skip: true };

      const clearCount = (fnStr.match(/_loginHandling\s*=\s*false/g) || []).length;

      const rFnStr = (typeof handleRedirectResult === 'function') ? handleRedirectResult.toString() : '';
      const hasSet = rFnStr.includes('_loginHandling = true') || rFnStr.includes('_loginHandling=true');

      return { skip: false, hasDeclare, clearCount, hasSet };
    });

    if (result.skip) return;
    if (!result.hasDeclare) throw new Error('_loginHandling 旗標未宣告（let _loginHandling = false 不存在），teacher.html 與 student.html 的登入競態防護仍不對稱');
    if (!result.hasSet)     throw new Error('handleRedirectResult() 未設旗標（_loginHandling = true 不存在）');
    if (result.clearCount < 3) throw new Error(
      `handleTeacherLoginUser() 只有 ${result.clearCount} 處清旗標，` +
      '提前 return 的路徑（非學校信箱、非管理員）與正常結束路徑需各自清旗標，' +
      '否則旗標會卡住導致 onAuthStateChanged 永久等待'
    );
  });

  await test('T-17B onAuthStateChanged 有 _loginHandling 輪詢等待邏輯', async () => {
    // 對稱於 student_test.js 的 S-17B
    const result = await page.evaluate(() => {
      const scripts = Array.from(document.querySelectorAll('script:not([src])'))
        .map(s => s.textContent).join('\n');

      const hasCheck   = scripts.includes('if (_loginHandling)') || scripts.includes('if(_loginHandling)');
      const hasWhile   = scripts.includes('while (_loginHandling') || scripts.includes('while(_loginHandling');
      const has15s     = scripts.includes('15000');
      const hasReturn  = scripts.includes('if (currentUser) return') || scripts.includes('if(currentUser)return');

      return { hasCheck, hasWhile, has15s, hasReturn };
    });

    if (!result.hasCheck)  throw new Error('onAuthStateChanged 未偵測 _loginHandling 旗標');
    if (!result.hasWhile)  throw new Error('onAuthStateChanged 未有 while 輪詢等待邏輯');
    if (!result.has15s)    throw new Error('onAuthStateChanged 等待逾時未設 15000ms 上限');
    if (!result.hasReturn) throw new Error('onAuthStateChanged 等待後未有 currentUser 判斷提前 return');
  });

  await test('T-SEC-33 isStoragePartitionedEnv() 已定義，且 googleTeacherLogin()／handleRedirectResult() 皆有呼叫做為 guard', async () => {
    // 背景：teacher.html 原本完全沒有這個函式，LINE 瀏覽器雖有頁面層級的擋法（隱藏
    // #login-card、顯示 #line-warning），但 seapp.com 代理與 sessionStorage 不可用
    // （無痕模式等）這兩種 storage-partitioned 情境完全沒有防護。更嚴重的是
    // handleRedirectResult() 原本無條件呼叫 getRedirectResult()（無 pending flag 守門，
    // 見 T-SEC-34），若同時又在 storage-partitioned 環境，任何老師只要打開 teacher.html
    // 就會在每次頁面載入時吃一次 "missing initial state" 例外。
    // 驗證三項特徵：①函式本身已定義；②googleTeacherLogin() 有呼叫它（popup 執行前）；
    // ③handleRedirectResult() 也有呼叫它（getRedirectResult() 之前）。
    const result = await page.evaluate(() => {
      const scripts = Array.from(document.querySelectorAll('script:not([src])'))
        .map(s => s.textContent).join('\n');
      const hasFnDef = /function\s+isStoragePartitionedEnv\s*\(/.test(scripts);

      const googleFnStr = (typeof googleTeacherLogin === 'function') ? googleTeacherLogin.toString() : '';
      const redirectFnStr = (typeof handleRedirectResult === 'function') ? handleRedirectResult.toString() : '';
      if (!googleFnStr || !redirectFnStr) return { skip: true };

      const usedInGoogle = /isStoragePartitionedEnv\s*\(\s*\)/.test(googleFnStr);
      const usedInRedirect = /isStoragePartitionedEnv\s*\(\s*\)/.test(redirectFnStr);

      return { skip: false, hasFnDef, usedInGoogle, usedInRedirect };
    });

    if (result.skip) return;
    if (!result.hasFnDef) throw new Error('isStoragePartitionedEnv() 未定義，teacher.html 對 seapp.com／sessionStorage 不可用環境仍無防護');
    if (!result.usedInGoogle) throw new Error('googleTeacherLogin() 未呼叫 isStoragePartitionedEnv() 做 guard');
    if (!result.usedInRedirect) throw new Error('handleRedirectResult() 未呼叫 isStoragePartitionedEnv() 做 guard');
  });

  await test('T-SEC-34 handleRedirectResult() 有 pending flag 守門，未觸發過 redirect 時不會呼叫 getRedirectResult()', async () => {
    // 背景：原本 handleRedirectResult() 在 DOMContentLoaded → waitForFirebase() 裡
    // 無條件呼叫，等同任何老師只要在 storage-partitioned 環境打開 teacher.html，即使
    // 他這次是打算用 popup 登入、從未觸發過 redirect，也會在每次頁面載入時先噴一次
    // "missing initial state" 例外，跳出誤導性的「APP 登入失敗」toast。修法比照
    // student.html：呼叫 getRedirectResult() 前，先檢查 sessionStorage 裡是否有
    // startTeacherRedirectLogin() 設下的 teacherRedirectLoginPending 旗標，沒有就直接
    // return，不呼叫 getRedirectResult()。
    const result = await page.evaluate(() => {
      const fnStr = (typeof handleRedirectResult === 'function') ? handleRedirectResult.toString() : '';
      if (!fnStr) return { skip: true };

      // 2026-07-14 修正：getRedirectIdx 原本用裸字串 fnStr.indexOf('getRedirectResult(')
      // 尋找呼叫位置，命中的其實是函式最上面解釋性註解裡提到「getRedirectResult()」這個
      // 字串本身的地方（第113字元附近），比真正的呼叫語句（await getRedirectResult(auth)，
      // 第1384字元附近）早了超過1000字元，導致 orderOK 誤判為 false——這是 S-SEC-08／
      // T-SEC-30／S-SEC-29 已經記錄過好幾次的同一種陷阱（regex／字串搜尋命中函式內部的
      // 解釋性註解），這次在 T-SEC-34 上第一次重演。teacher.html 的程式碼本身沒有問題，
      // pending flag 檢查確實寫在真正的 getRedirectResult() 呼叫之前，是這條測試的比對
      // 方式不夠精確。修法：改用 search() 錨定實際呼叫語法（await getRedirectResult(auth)），
      // 只會命中真正的呼叫語句，不會誤命中提及這個名字的註解文字。
      const hasPendingCheck = /if\s*\(\s*!sessionStorage\.getItem\(\s*['"]teacherRedirectLoginPending['"]\s*\)\s*\)\s*return;/.test(fnStr);
      // 確認這個檢查在函式最前段（早於 getRedirectResult 呼叫），避免形同虛設
      const pendingIdx = fnStr.search(/sessionStorage\.getItem\(\s*['"]teacherRedirectLoginPending['"]\s*\)/);
      const getRedirectIdx = fnStr.search(/await\s+getRedirectResult\s*\(\s*auth\s*\)/);
      const orderOK = pendingIdx !== -1 && getRedirectIdx !== -1 && pendingIdx < getRedirectIdx;

      // startTeacherRedirectLogin() 有寫入這個 pending flag（否則守門邏輯永遠擋下合法的 redirect 登入）
      const startFnStr = (typeof startTeacherRedirectLogin === 'function') ? startTeacherRedirectLogin.toString() : '';
      const startSetsFlag = /sessionStorage\.setItem\(\s*['"]teacherRedirectLoginPending['"]/.test(startFnStr);

      return { skip: false, hasPendingCheck, orderOK, startSetsFlag };
    });

    if (result.skip) return;
    if (!result.hasPendingCheck) throw new Error('handleRedirectResult() 找不到 pending flag 守門（!sessionStorage.getItem("teacherRedirectLoginPending") return），任何 storage-partitioned 環境打開 teacher.html 都會誤觸發 getRedirectResult() 例外');
    if (!result.orderOK) throw new Error('handleRedirectResult() 的 pending flag 檢查沒有寫在 getRedirectResult() 呼叫之前，守門形同虛設');
    if (!result.startSetsFlag) throw new Error('startTeacherRedirectLogin() 沒有寫入 teacherRedirectLoginPending，會讓 handleRedirectResult() 的守門邏輯連合法的 redirect 登入也一併擋下');
  });

  await test('T-SEC-35 googleTeacherLogin() 一律先試 signInWithPopup()，失敗（非使用者取消）時 fallback 到 signInWithRedirect()', async () => {
    // 背景：2026-07-12 拿掉「standalone 一律先走 redirect」的舊分支，改成不分 standalone
    // 與否，一律先試 popup、任何失敗（除了使用者主動取消）都自動 fallback 到 redirect。
    // 這個重大改版當時完全沒有對應測試（全文搜尋 popup-first、2026-07-12 皆零命中），
    // 這裡補上，跟 student_test.js 的 S-SEC-34 對稱。
    const result = await page.evaluate(() => {
      const fnStr = (typeof googleTeacherLogin === 'function') ? googleTeacherLogin.toString() : '';
      if (!fnStr) return { skip: true };

      const hasPopupCall = /signInWithPopup\s*\(/.test(fnStr);
      const hasFallbackCall = /startTeacherRedirectLogin\s*\(\s*\)/.test(fnStr);
      const hasCancelGuard = /popup-closed-by-user/.test(fnStr) && /cancelled-popup-request/.test(fnStr);

      // 呼叫順序：signInWithPopup 在 catch(e) 之前，startTeacherRedirectLogin 在 catch(e) 之後
      const popupIdx = fnStr.search(/signInWithPopup\s*\(/);
      const catchIdx = fnStr.indexOf('catch(e)');
      const fallbackIdx = fnStr.search(/startTeacherRedirectLogin\s*\(\s*\)/);
      const orderOK = popupIdx !== -1 && catchIdx !== -1 && fallbackIdx !== -1 &&
        popupIdx < catchIdx && catchIdx < fallbackIdx;

      // 2026-07-14 修正：這條負向檢查（確認舊分支「不存在」）原本直接對整段函式字串
      // （含註解）做鄰近字元搜尋，屬於僥倖通過——目前 isStandaloneApp() 附近 200 字內的
      // 中文說明剛好沒有直接寫出 signInWithRedirect／startTeacherRedirectLogin 這兩個
      // 英文字面詞，但這幾行註解講的內容正是「為什麼不再用 redirect」這件事本身，未來
      // 改註解措辭時很容易不小心把這兩個詞寫進 200 字窗口內，導致這條測試在程式碼完全
      // 正確的情況下無端失敗——跟 T-SEC-34 的 getRedirectIdx 是同一類陷阱（S-SEC-08／
      // T-SEC-30／S-SEC-29 也踩過），只是這次剛好還沒真的爆炸。修法：先過濾掉「整行都是
      // 註解」的行（trim 後以 // 開頭），只在剩餘的程式碼行上做鄰近搜尋，這樣即使未來
      // 註解怎麼寫都不會被誤判，只有真正的程式碼結構（例如舊分支被重新加回來）才會被抓到。
      const codeOnlyLines = fnStr.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const noOldStandaloneBranch = !/isStandaloneApp\s*\(\s*\)[\s\S]{0,200}(signInWithRedirect|startTeacherRedirectLogin)/.test(codeOnlyLines);

      return { skip: false, hasPopupCall, hasFallbackCall, hasCancelGuard, orderOK, noOldStandaloneBranch };
    });

    if (result.skip) return;
    if (!result.hasPopupCall) throw new Error('googleTeacherLogin() 找不到 signInWithPopup() 呼叫');
    if (!result.hasFallbackCall) throw new Error('googleTeacherLogin() 找不到 startTeacherRedirectLogin() fallback 呼叫');
    if (!result.hasCancelGuard) throw new Error('googleTeacherLogin() 找不到「使用者主動取消不重試」的判斷（auth/popup-closed-by-user／auth/cancelled-popup-request）');
    if (!result.orderOK) throw new Error('googleTeacherLogin() 的呼叫順序不對：應是先試 signInWithPopup()，失敗（catch）後才呼叫 startTeacherRedirectLogin() fallback');
    if (!result.noOldStandaloneBranch) throw new Error('googleTeacherLogin() 疑似殘留「standalone 一律先走 redirect」的舊分支，2026-07-12 應已拿掉');
  });

  // ════════════════════════════════════════
  // T-SEC-36 ～ T-SEC-41　2026-07-17 新增：每月最少應繳篇數（minEntries）
  // ════════════════════════════════════════
  // 背景：teacher.html 主頁（loadTeacherDashboard()）2026-07-16 起已改用
  // 「entries.length >= minEntries」判斷一份月記是否算已繳，但「統計總覽→繳交狀況」頁籤
  // （loadSubmitStats()）與 Excel 匯出（exportAllStatsExcel()）當時仍只看「月記文件存不存在」，
  // 使用者實測發現兩套標準不一致（同一位學生同一個月，主頁顯示「未繳（已交1篇，尚差1篇）」，
  // 統計總覽卻顯示✓已繳）。修正後又從使用者提供的截圖發現主頁自己內部也有同類矛盾——
  // 「本月已繳」統計卡片（completeSeats，篇數需達標）跟「本月已繳名單」面板
  // （window._statLists.submitted，原本是 activeJournals，本月有存檔就算）標準不一致。

  await test('T-SEC-36 resolveMinEntries()／isJournalComplete() 篇數判斷邏輯正確', async () => {
    // 直接呼叫函式本體帶入合成資料驗證，而非只看原始碼字串——這兩個函式都是不依賴 DOM／
    // Firestore 的純函式，可以直接測試行為本身。
    const result = await page.evaluate(() => {
      if (typeof resolveMinEntries !== 'function' || typeof isJournalComplete !== 'function')
        return { skip: true };

      const deadlineMap = { '115-1-7': { minEntries: 2 } };

      const fallbackNoDoc    = resolveMinEntries(undefined) === 1;
      const fallbackNoField  = resolveMinEntries({}) === 1;
      const fallbackZero     = resolveMinEntries({ minEntries: 0 }) === 1;
      const fallbackNonInt   = resolveMinEntries({ minEntries: 1.5 }) === 1;
      const respectsSetValue = resolveMinEntries({ minEntries: 2 }) === 2;

      const noJournal      = isJournalComplete(null, deadlineMap) === false;
      const oneEntryNeedTwo = isJournalComplete({ semester: '115-1', month: 7, entries: [{}] }, deadlineMap) === false;
      const twoEntriesOK    = isJournalComplete({ semester: '115-1', month: 7, entries: [{}, {}] }, deadlineMap) === true;
      const noEntriesField  = isJournalComplete({ semester: '115-1', month: 7 }, deadlineMap) === false;
      const defaultsToOne   = isJournalComplete({ semester: '115-2', month: 3, entries: [{}] }, deadlineMap) === true;

      return {
        skip: false,
        fallbackNoDoc, fallbackNoField, fallbackZero, fallbackNonInt, respectsSetValue,
        noJournal, oneEntryNeedTwo, twoEntriesOK, noEntriesField, defaultsToOne,
      };
    });

    if (result.skip) return;
    if (!result.fallbackNoDoc || !result.fallbackNoField || !result.fallbackZero || !result.fallbackNonInt)
      throw new Error('resolveMinEntries() 對未設定/非法 minEntries 未正確 fallback 為 1');
    if (!result.respectsSetValue)
      throw new Error('resolveMinEntries() 未正確讀出已設定的 minEntries 值');
    if (!result.noJournal)
      throw new Error('isJournalComplete(null,...) 應回傳 false（沒有月記本來就不算完成）');
    if (!result.oneEntryNeedTwo)
      throw new Error('isJournalComplete() 未正確擋下「只交1篇但規定2篇」的情境——這正是本次要修正的核心落差本身');
    if (!result.twoEntriesOK)
      throw new Error('isJournalComplete() 誤判「篇數已達標」的月記為未完成');
    if (!result.noEntriesField)
      throw new Error('isJournalComplete() 對缺少 entries 欄位的月記未視為未完成（應 fallback 為 0 篇）');
    if (!result.defaultsToOne)
      throw new Error('isJournalComplete() 對未設定 minEntries 的月份未 fallback 為預設 1 篇');
  });

  await test('T-SEC-37 statusSymbolForJournal() 篇數不足回傳新符號△，不再跟已達標的✓混淆', async () => {
    // 「統計總覽→繳交狀況」頁籤與 Excel 匯出圖例原本只有 ✓／▲／✗ 三種符號，篇數不足的
    // 月記會被歸類成✓（因為舊版只檢查月記文件存不存在）。新增△獨立顯示，這裡驗證四種
    // 情境的符號都正確。
    const result = await page.evaluate(() => {
      if (typeof statusSymbolForJournal !== 'function') return { skip: true };
      const deadlineMap = { '115-1-7': { minEntries: 2, closeDate: '2026-07-31' } };

      const miss = statusSymbolForJournal(null, deadlineMap) === '✗';
      const incomplete = statusSymbolForJournal(
        { semester: '115-1', month: 7, entries: [{}], submittedAt: '2026-07-10T00:00:00' }, deadlineMap
      ) === '△';
      const doneOnTime = statusSymbolForJournal(
        { semester: '115-1', month: 7, entries: [{}, {}], submittedAt: '2026-07-10T00:00:00' }, deadlineMap
      ) === '✓';
      const doneLate = statusSymbolForJournal(
        { semester: '115-1', month: 7, entries: [{}, {}], submittedAt: '2026-08-10T00:00:00' }, deadlineMap
      ) === '▲';

      return { skip: false, miss, incomplete, doneOnTime, doneLate };
    });

    if (result.skip) return;
    if (!result.miss) throw new Error('沒有月記時應回傳 ✗');
    if (!result.incomplete) throw new Error('篇數不足時應回傳 △，不應仍顯示成 ✓ 已繳（這正是本次要修的落差本身）');
    if (!result.doneOnTime) throw new Error('篇數達標且準時繳交時應回傳 ✓');
    if (!result.doneLate) throw new Error('篇數達標但遲交時應回傳 ▲');
  });

  await test('T-SEC-38 「統計總覽」與「Excel 匯出」皆改用 isJournalComplete() 判斷已繳（避免任一處漏改重現落差）', async () => {
    // 這兩個函式上方都留了提到 isJournalComplete() 這個名字的說明性註解，先過濾掉整行都是
    // 註解的行才做關鍵字搜尋，避免像 S-SEC-08／T-SEC-30／T-SEC-34 那樣 regex 命中的其實是
    // 註解文字本身、而非真正的呼叫語句。
    const result = await page.evaluate(() => {
      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const submitStrRaw = (typeof loadSubmitStats === 'function') ? loadSubmitStats.toString() : '';
      const excelStrRaw  = (typeof exportAllStatsExcel === 'function') ? exportAllStatsExcel.toString() : '';
      if (!submitStrRaw || !excelStrRaw) return { skip: true };
      const submitStr = codeOnly(submitStrRaw);
      const excelStr  = codeOnly(excelStrRaw);

      const statsUsesComplete = /isJournalComplete\s*\(/.test(submitStr);
      const excelUsesComplete = /isJournalComplete\s*\([^)]*\)\)\s*submitted\+\+/.test(excelStr);
      const legendHasIncomplete = submitStrRaw.includes('篇數不足');

      return { skip: false, statsUsesComplete, excelUsesComplete, legendHasIncomplete };
    });

    if (result.skip) return;
    if (!result.statsUsesComplete)
      throw new Error('loadSubmitStats() 的儲存格判斷（濾掉註解行後）找不到 isJournalComplete() 呼叫，「繳交狀況」頁籤可能又跟主頁的篇數標準脫鉤');
    if (!result.excelUsesComplete)
      throw new Error('exportAllStatsExcel() 的「已繳/合計」計算（濾掉註解行後）找不到 isJournalComplete() 呼叫，Excel 匯出可能又跟主頁的篇數標準脫鉤');
    if (!result.legendHasIncomplete)
      throw new Error('「繳交狀況」頁籤圖例未提及「篇數不足」，使用者可能看不懂新符號△代表什麼');
  });

  await test('T-SEC-39 「截止日期設定」快速套用新增「最少應繳篇數」子區塊 C，applyBatchMinEntries() 邏輯正確', async () => {
    // 背景：最少篇數（dl-min-{m}）原本只能在③逐月微調表格逐月輸入，這裡新增子區塊 C
    // 可一次套用到整學期所有月份。關鍵陷阱：③逐月微調表格本身刻意不預先帶出已存的開放/
    // 截止日（「整組重填後送出」設計），若只套最少篇數、日期欄位是空的，儲存時會被
    // saveAllDeadlines() 的 `!openRaw && !closeRaw` 邏輯整月跳過——applyBatchMinEntries()
    // 因此需要先讀一次既有期限資料，把已存在的日期一併帶入，這裡一併驗證這個防呆存在。
    await page.evaluate(() => { if (typeof showPage === 'function') showPage('t-deadline'); });
    await waitForPage(page, 't-deadline', 6000);

    const uiCheck = await page.evaluate(() => {
      const input = document.getElementById('batch-min-entries');
      const btn = Array.from(document.querySelectorAll('button'))
        .find(b => b.getAttribute('onclick') === 'applyBatchMinEntries()');
      return { hasInput: !!input, hasButton: !!btn };
    });
    if (!uiCheck.hasInput) throw new Error('找不到 #batch-min-entries 輸入框，快速套用最少篇數的 UI 缺失');
    if (!uiCheck.hasButton) throw new Error('找不到呼叫 applyBatchMinEntries() 的按鈕');

    const fnCheck = await page.evaluate(() => {
      if (typeof applyBatchMinEntries !== 'function') return { skip: true };
      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const fnStr = codeOnly(applyBatchMinEntries.toString());
      return {
        skip: false,
        validatesInteger: /Number\.isInteger\(\s*minEntries\s*\)/.test(fnStr),
        fillsAllMonths: fnStr.includes('dl-min-'),
        fetchesExistingDeadlines: /getDocs\s*\(\s*collection\s*\(\s*db\s*,\s*['"]deadlines['"]\s*\)\s*\)/.test(fnStr),
        avoidsOverwritingTypedDates: fnStr.includes('alreadyTyped'),
      };
    });
    if (fnCheck.skip) return;
    if (!fnCheck.validatesInteger)
      throw new Error('applyBatchMinEntries() 未驗證輸入值是否為 >=1 的整數');
    if (!fnCheck.fillsAllMonths)
      throw new Error('applyBatchMinEntries() 找不到套用到 dl-min-{m} 各月輸入框的邏輯');
    if (!fnCheck.fetchesExistingDeadlines)
      throw new Error('applyBatchMinEntries() 未讀取既有的 deadlines 集合，可能導致只填最少篇數、日期空白的月份被 saveAllDeadlines() 略過');
    if (!fnCheck.avoidsOverwritingTypedDates)
      throw new Error('applyBatchMinEntries() 未避免覆蓋畫面上已經填過的開放/截止日欄位');
  });

  await test('T-SEC-40 copyMissingList() 複製到剪貼簿的文字不含姓名，只留座號＋篇數註記', async () => {
    // 背景：複製名單原本連姓名一起複製，手機上不同姓名長度會讓每行對不齊、排版容易顯得亂；
    // 新增 labelNoName 欄位只在複製文字裡使用，畫面上的「本月未繳名單」列表本身完全不受
    // 影響（仍照舊顯示座號＋姓名）。這裡直接餵入合成資料呼叫真正的 copyMissingList()，
    // 攔截 navigator.clipboard.writeText() 檢查複製出來的實際文字內容，而非只做靜態字串比對。
    const hasFn = await page.evaluate(() => typeof copyMissingList === 'function');
    if (!hasFn) return;

    // 2026-10-23 第三次修正（直接拿掉「等待 loadTeacherDashboard()」這整個步驟，而不是再調整
    // 等待條件）。這條測試先前兩次「時好時壞」的修法（2026-07-18 等 #loading-overlay 隱藏、
    // 2026-07-23 改等 window._missingWithCount 變回陣列）要防的都是同一個競態：當時的
    // copyMissingList() 是 async 函式，在讀取 window._missingWithCount 之前還夾著一次
    // await getDoc()（讀當月截止日），這個 await 空檔會讓背景 fire-and-forget 的
    // loadTeacherDashboard()（showPage('t-dashboard') 觸發）有機會完成，並用真實班級資料蓋掉
    // 測試注入的合成資料，所以測試才必須先等 dashboard 載入完。
    // 但 2026-08-04 起 copyMissingList() 已改成單純同步函式（不含任何 await，截止日字串改由
    // loadTeacherDashboard() 預先算好存進 window._missingDeadlineStr，見 teacher.html 該函式
    // 上方註解），下方「覆寫合成資料 → 呼叫 copyMissingList()」整段在同一個同步執行回合內
    // 完成，JS 單執行緒下沒有任何背景任務能插進來覆寫——原本要防的競態已經不存在。
    // 此後保留「先 showPage('t-dashboard')、再等 _missingWithCount 變回陣列」反而成為這條測試
    // 唯一的失敗來源：loadTeacherDashboard() 要平行讀 students／collectionGroup(journals)／
    // deadlines 三個集合，各自套 5 秒 withTimeout，任一個逾時就直接進 catch、只會 toast
    // 「主頁資料載入失敗」，window._missingWithCount 永遠不會被寫入，測試便空等滿 15 秒後失敗
    // ——測試結果取決於「真實 Firestore 當下夠不夠快」，跟 copyMissingList() 本身對不對無關
    // （2026-10-23 報告中的 T-SEC-40 失敗即為此現象：15 秒內未變回陣列）。
    // 修法：不再觸發、也不再等待 loadTeacherDashboard()，這條測試完全不依賴真實資料載入。
    // 為避免「同步」這個前提日後悄悄失效（copyMissingList() 若又變回含 await 的非同步版本，
    // 舊的競態就會回來），下方改為先確認它仍是同步函式；不是的話明確失敗並說明原因，
    // 而不是靜默變成新的間歇性失敗。
    const result = await page.evaluate(async () => {
      // 比照陷阱19：先濾掉整行註解再搜尋，避免命中函式內解釋性文字
      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const fnStr = codeOnly(copyMissingList.toString());
      const isSync = !/^\s*async\b/.test(fnStr) && !/\bawait\b/.test(fnStr);
      if (!isSync) return { isSync, captured: null };

      let captured = null;
      const originalWriteText = navigator.clipboard.writeText.bind(navigator.clipboard);
      // 攔截剪貼簿寫入：copyMissingList() 呼叫 navigator.clipboard.writeText(text) 時
      // 同步把 text 存起來（不是在 .then() 回呼裡才存，因為 copyMissingList() 本身沒有
      // await 這個呼叫，用 .then()/.catch() 是 fire-and-forget，若改成非同步存取可能
      // 讀不到值）
      navigator.clipboard.writeText = (text) => { captured = text; return Promise.resolve(); };

      window._missingWithCount = [
        { label: '00 測試學生甲', labelNoName: '00', sno: '00', name: '測試學生甲', missCount: 1, partial: false },
        { label: '01 測試學生乙（已交1篇，尚差1篇）', labelNoName: '01（已交1篇，尚差1篇）', sno: '01', name: '測試學生乙', missCount: 1, partial: true },
      ];
      window._statLists = window._statLists || {};
      window._statLists.missing = window._missingWithCount.map(s => s.label);

      // 2026-12-27：主頁沒載入成功時 copyMissingList() 會被 dashboardBlocked() 擋下
      const prevReady = window._dashboardReady;
      window._dashboardReady = true;
      try {
        await copyMissingList();
      } finally {
        window._dashboardReady = prevReady;
        navigator.clipboard.writeText = originalWriteText;
      }
      return { isSync, captured };
    });

    if (!result.isSync)
      throw new Error('copyMissingList() 又變回含 async／await 的非同步函式——本測試「同一個同步回合內覆寫合成資料並呼叫」的前提失效，背景的 loadTeacherDashboard() 可能再次在 await 空檔蓋掉合成資料；請重新評估是否要恢復「先觸發並等待 loadTeacherDashboard() 真正寫入 window._missingWithCount」的步驟（見本測試上方 2026-10-23 說明與陷阱21／23）');
    if (!result.captured)
      throw new Error('copyMissingList() 沒有呼叫 navigator.clipboard.writeText()，可能執行中拋出例外');
    if (result.captured.includes('測試學生甲'))
      throw new Error('複製出來的文字仍包含姓名「測試學生甲」，未依需求移除姓名');
    if (result.captured.includes('測試學生乙'))
      throw new Error('複製出來的文字仍包含姓名「測試學生乙」，未依需求移除姓名');
    if (!result.captured.includes('00'))
      throw new Error('複製出來的文字遺失座號 00');
    if (!result.captured.includes('01（已交1篇，尚差1篇）'))
      throw new Error('複製出來的文字未保留篇數註記（已交1篇，尚差1篇）');
  });

  await test('T-SEC-41 「本月已繳名單」（_statLists.submitted）改用 completeSeats 篩選，避免跟「本月已繳」卡片矛盾', async () => {
    // 背景：loadTeacherDashboard() 原本用 activeJournals（本月有存檔就算，不論篇數）建立
    // window._statLists.submitted（本月已繳名單面板的資料來源），但「本月已繳」統計卡片
    // 本身（stat-submitted）用的是 completeSeats（篇數需達標）——同一頁面會出現「本月已繳」
    // 顯示0，但「本月已繳名單」面板卻列出好幾位只交1篇（規定2篇）學生的矛盾畫面，是使用者
    // 實測截圖發現的真實案例。
    const result = await page.evaluate(() => {
      if (typeof loadTeacherDashboard !== 'function') return { skip: true };
      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const fnStr = codeOnly(loadTeacherDashboard.toString());

      const submittedUsesCompleteSeats = /submitted:\s*activeJournals\.filter\(\s*j\s*=>\s*completeSeats\.has\(\s*j\.seatNo\s*\)\s*\)/.test(fnStr);
      const hasPartialFlag = /const\s+partial\s*=\s*thisEntriesCount\s*>\s*0/.test(fnStr);

      return { skip: false, submittedUsesCompleteSeats, hasPartialFlag };
    });

    if (result.skip) return;
    if (!result.submittedUsesCompleteSeats)
      throw new Error('window._statLists.submitted 未用 completeSeats 篩選，可能又跟「本月已繳」統計卡片的篇數標準脫鉤，重現「本月已繳0人但已繳名單列出好幾人」的矛盾畫面');
    if (!result.hasPartialFlag)
      throw new Error('_missingWithCount 的 partial 標記遺失，「本月未繳名單」無法區分「完全沒交」與「有交但篇數不足」兩種狀態');
  });

  await test('T-SEC-42 push-enable-modal 相關函式與 DOM 元素完整存在，maybeShowPushEnableModal() 有登入狀態守門', async () => {
    // 2026-07-17 新增。與 student_test.js 的 S-SEC-38 對稱。#push-enable-modal／
    // maybeShowPushEnableModal()／enablePushFromModal() 是 2026-07-16 新增、目前唯一
    // 決定老師裝置能否收到任何推播的入口（見 AI_推播系統說明.md 第六節 #22），上線後
    // 一直完全沒有自動化測試覆蓋，靠人工實測驗證，缺回歸保護網。比照 T-SEC-31 的模式
    // 補上靜態分析。
    //
    // 同時驗證 2026-07-17 補修的登入狀態守門：maybeShowPushEnableModal() 由 enterApp()
    // 尾端的 setTimeout(...,1500) 排程觸發，若老師在這 1.5 秒窗口內登出，currentUser
    // 可能已被清空，原本沒有檢查會讓彈窗在跟登入狀態不一致的情況下顯示。
    //
    // 四項檢查（與 S-SEC-38 同構）：
    //   1. maybeShowPushEnableModal() 開頭有 currentUser?.uid 守門（本次補修的重點）——
    //      用 codeOnly() 過濾掉整行註解再比對，避免像 S-SEC-08／T-SEC-30／T-SEC-34 那樣
    //      被函式內部解釋性註解誤判命中。
    //   2. enablePushFromModal() 有呼叫 closeModal('push-enable-modal') 與
    //      initPushNotifications()。
    //   3. enterApp() 尾端有 setTimeout(maybeShowPushEnableModal, 1500)。
    //   4. #push-enable-modal 這個 DOM 元素確實存在於頁面上。
    const result = await page.evaluate(() => {
      const hasFns = typeof maybeShowPushEnableModal === 'function'
        && typeof enablePushFromModal === 'function'
        && typeof enterApp === 'function';
      if (!hasFns) return { skip: true };

      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const maybeFnStr = codeOnly(maybeShowPushEnableModal.toString());
      const enableFnStr = codeOnly(enablePushFromModal.toString());
      const enterAppFnStr = codeOnly(enterApp.toString());

      const hasLoginGuard = /if\s*\(\s*!currentUser\?\.uid\s*\)\s*return;/.test(maybeFnStr);
      const guardBeforeShow = (() => {
        const guardIdx = maybeFnStr.search(/!currentUser\?\.uid/);
        const showIdx = maybeFnStr.search(/classList\.remove\(\s*['"]hidden['"]\s*\)/);
        return guardIdx !== -1 && showIdx !== -1 && guardIdx < showIdx;
      })();

      const closesModal = /closeModal\(\s*['"]push-enable-modal['"]\s*\)/.test(enableFnStr);
      const callsInit = /initPushNotifications\s*\(\s*\)/.test(enableFnStr);

      const schedulesModal = /setTimeout\(\s*maybeShowPushEnableModal\s*,\s*1500\s*\)/.test(enterAppFnStr);

      const modalElExists = document.getElementById('push-enable-modal') !== null;

      return {
        skip: false,
        hasLoginGuard,
        guardBeforeShow,
        closesModal,
        callsInit,
        schedulesModal,
        modalElExists,
      };
    });
    if (result.skip) return;
    if (!result.hasLoginGuard)
      throw new Error(
        'maybeShowPushEnableModal() 找不到 !currentUser?.uid 登入狀態守門——' +
        '2026-07-17 補修：若老師在 enterApp() 排程的 1.5 秒窗口內登出，' +
        'currentUser 可能已被清空，彈窗理論上仍可能顯示在畫面上'
      );
    if (!result.guardBeforeShow)
      throw new Error('maybeShowPushEnableModal() 的登入狀態守門沒有寫在顯示彈窗（classList.remove(\'hidden\')）之前');
    if (!result.closesModal || !result.callsInit)
      throw new Error('enablePushFromModal() 沒有同時呼叫 closeModal(\'push-enable-modal\') 與 initPushNotifications()');
    if (!result.schedulesModal)
      throw new Error('enterApp() 找不到 setTimeout(maybeShowPushEnableModal, 1500)，彈窗機制的唯一觸發點消失');
    if (!result.modalElExists)
      throw new Error('#push-enable-modal 這個 DOM 元素不存在於頁面上，maybeShowPushEnableModal() 顯示的目標消失了');
  });

  await test('T-SEC-43 getJournalCompany() 改為月記優先於名冊備援，loadSalaryStats()／renderSalaryAlerts() 皆已改呼叫共用函式（12號徐偉哲換公司後從薪資統計消失的根本修正）', async () => {
    // 背景：getJournalCompany() 原本是「名冊優先」（stuCompanyMap[j.seatNo] || j.company），
    // 導致已經換過公司的學生，舊月記也被追溯算成名冊上「目前」登記的那一間；若名冊資料
    // 又混進跨學期同座號的舊格式殘留文件，甚至可能整份查詢結果被歸到查詢範圍內根本不
    // 存在的舊公司、被公司篩選清單排除在外——這正是徐偉哲（12號）7月薪資記錄從「統計
    // 總覽→薪資統計」消失的根本原因。修法：改成「月記自己的 company 優先，名冊只在
    // 月記完全沒填時才當備援」。這裡直接呼叫真正的函式驗證行為，而非只做原始碼字串比對。
    const result = await page.evaluate(() => {
      if (typeof getJournalCompany !== 'function' || typeof normalizeCompanyName !== 'function')
        return { skip: true };

      // 2026-07-23 補修：stuCompanyMap 改用「學期＋座號」複合 key（跟 getJournalCompany()
      // 現在的讀取方式一致，見下方 loadSalaryStats() 那次補齊第4處的修法），mock 的月記
      // 物件也補上 semester 欄位——真實 Firestore 月記文件一定有 semester，這裡原本沒帶
      // 這個欄位單純是因為寫測試當下 getJournalCompany() 還是裸座號查找，這次一併同步。
      const stuCompanyMap = { '115-1-12': '金華節能空調科技有限公司' };

      // 核心情境：月記自己有 company，名冊是不同（更新過）的公司 → 必須以月記為準
      const journalWins = getJournalCompany({ seatNo: '12', semester: '115-1', company: '沙鹿冷氣有限公司' }, stuCompanyMap) === '沙鹿冷氣有限公司';
      // 備援情境：月記完全沒有 company（理論上不該發生的舊資料）→ 才退回名冊
      const rosterFallback = getJournalCompany({ seatNo: '12', semester: '115-1', company: '' }, stuCompanyMap) === '金華節能空調科技有限公司';
      // 兩者皆無資料 → normalizeCompanyName() 的預設值「未填寫」
      const bothMissingFallback = getJournalCompany({ seatNo: '99', semester: '115-1', company: '' }, {}) === '未填寫';

      // loadSalaryStats() 不應再重複維護一份「j.company || getJournalCompany(...)」的判斷，
      // 應直接呼叫共用函式本身——避免同一套邏輯分別寫在兩處、忘記同步。先用 codeOnly()
      // 過濾掉整行都是註解的行再檢查，避開「regex 命中函式內部解釋性註解」這個本專案
      // 已經記錄過好幾次的陷阱（S-SEC-08／T-SEC-30／T-SEC-34 等）。
      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const salaryFnStr = (typeof loadSalaryStats === 'function') ? codeOnly(loadSalaryStats.toString()) : '';
      const salaryUsesSharedFn = /company:\s*getJournalCompany\(\s*j\s*,\s*stuCompanyMap\s*\)/.test(salaryFnStr);
      const salaryNoDuplicateLogic = !/company:\s*j\.company\s*\|\|\s*getJournalCompany/.test(salaryFnStr);

      // 2026-08-11 補修：「薪資缺漏」清單原本的 getJournalCompany() 呼叫寫在
      // renderSalaryAlerts() 內部的 missingItems() 這個區域函式裡（當時這條斷言檢查的
      // 就是 renderSalaryAlerts.toString()）；2026-08-11「薪資缺漏依月份分組＋複製」
      // 重構把這段邏輯搬到新的頂層共用函式 computeSalaryMissingGroups()（
      // renderSalaryMissingGroupedHtml() 只負責畫面渲染，不碰 stuCompanyMap），
      // renderSalaryAlerts() 本身現在只是呼叫這個函式取得結果，字串裡已經找不到這行
      // 呼叫——這條測試因此在正式環境跑出「T-SEC-43 失敗」（見 2026-08-11
      // test-report.txt），但不是 getJournalCompany() 邏輯本身壞掉，是函式搬家後測試
      // 檢查的目標沒有跟著搬。修法：改成直接檢查 computeSalaryMissingGroups.toString()
      // ——跟陷阱24（`stuCompanyMap` key 格式改變、測試 fixture 沒跟上）、陷阱25
      // （驗證邏輯抽成共用函式後、依賴讀原始碼字面文字的檢查機制沒跟著看見）是同一類
      // 「修改共用函式時，要盤點有哪些測試直接讀它的原始碼字串」的教訓，詳見
      // AI_測試架構說明.md。
      const missingGroupsFnStr = (typeof computeSalaryMissingGroups === 'function') ? codeOnly(computeSalaryMissingGroups.toString()) : '';
      const alertsUsesSharedFn = /const company = getJournalCompany\(\s*j\s*,\s*stuCompanyMap\s*\)/.test(missingGroupsFnStr);
      const alertsNoOldPattern = !/stuCompanyMap\[j\.seatNo\]\s*\|\|\s*j\.company/.test(missingGroupsFnStr);

      return {
        skip: false, journalWins, rosterFallback, bothMissingFallback,
        salaryUsesSharedFn, salaryNoDuplicateLogic, alertsUsesSharedFn, alertsNoOldPattern,
      };
    });

    if (result.skip) return;
    if (!result.journalWins)
      throw new Error('getJournalCompany() 仍是名冊優先——這正是換過公司的學生從薪資統計消失的根本原因，尚未修正');
    if (!result.rosterFallback)
      throw new Error('getJournalCompany() 在月記完全沒有 company 時，未正確退回名冊備援值');
    if (!result.bothMissingFallback)
      throw new Error('getJournalCompany() 兩者皆無資料時，未正確 fallback 為「未填寫」');
    if (!result.salaryUsesSharedFn)
      throw new Error('loadSalaryStats() 未直接呼叫 getJournalCompany() 設定 company 欄位');
    if (!result.salaryNoDuplicateLogic)
      throw new Error('loadSalaryStats() 仍殘留「j.company || getJournalCompany(...)」的重複判斷，未簡化為直接呼叫共用函式');
    if (!result.alertsUsesSharedFn)
      throw new Error('computeSalaryMissingGroups()（薪資缺漏分組邏輯，2026-08-11 從 renderSalaryAlerts() 內部搬出）未改呼叫 getJournalCompany()');
    if (!result.alertsNoOldPattern)
      throw new Error('computeSalaryMissingGroups() 仍殘留舊的「stuCompanyMap[j.seatNo] || j.company」名冊優先判斷');
  });

  await test('T-SEC-44 公司篩選清單改由「目前日期範圍內的月記」自己的 company 欄位建立，不再讀取整個 /students 集合；loadWorkTypeStats() 補上一致的清單建立呼叫', async () => {
    // 背景：loadLocationStats() 原本用「從學生資料讀取」建立公司篩選清單（讀整個
    // /students 集合，任何學期、任何格式皆算入），會把跨學期同座號殘留的舊公司名稱
    // 一起塞進篩選清單，即使那間公司跟目前查詢範圍內任何一份月記都無關——這正是篩選
    // 清單裡會冒出「沙鹿」這類跟目前資料無關的舊公司選項的根本原因。loadWorkTypeStats()
    // 原本完全沒有呼叫 populateCompanyFilter()，篩選清單完全被動依賴「地點統計／薪資
    // 統計哪一個先跑完」這個競態（三個頁籤各自有獨立日期區間，可能顯示到不相干範圍
    // 算出來的清單）。這裡用 codeOnly() 過濾掉整行都是註解的行再檢查。
    const result = await page.evaluate(() => {
      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const locFnStr = (typeof loadLocationStats === 'function') ? codeOnly(loadLocationStats.toString()) : '';
      const worktypeFnStr = (typeof loadWorkTypeStats === 'function') ? codeOnly(loadWorkTypeStats.toString()) : '';
      const salaryFnStr = (typeof loadSalaryStats === 'function') ? codeOnly(loadSalaryStats.toString()) : '';
      if (!locFnStr || !worktypeFnStr || !salaryFnStr) return { skip: true };

      const locNoOldRosterCompanySet = !/companySet\.add\(\s*d\.data\(\)\.company\s*\)/.test(locFnStr);
      const locBuildsFromJournals = /const companies = journals\.map\(j => j\.company\)\.filter\(Boolean\)/.test(locFnStr);
      const locCallsPopulate = /populateCompanyFilter\(companies\)/.test(locFnStr);

      const worktypeBuildsFromJournals = /const companies = journals\.map\(j => j\.company\)\.filter\(Boolean\)/.test(worktypeFnStr);
      const worktypeCallsPopulate = /populateCompanyFilter\(companies\)/.test(worktypeFnStr);
      // populateCompanyFilter() 必須在 getSelectedCompanies() 之前呼叫，篩選清單才能在
      // 讀取「目前勾選了哪些公司」之前先被刷新成這個頁籤自己算出來的清單
      const populateIdx = worktypeFnStr.indexOf('populateCompanyFilter(companies)');
      const selectedIdx = worktypeFnStr.indexOf('getSelectedCompanies()');
      const worktypeOrderOK = populateIdx !== -1 && selectedIdx !== -1 && populateIdx < selectedIdx;

      const salaryCallsPopulate = /populateCompanyFilter\(companies\)/.test(salaryFnStr);

      return {
        skip: false,
        locNoOldRosterCompanySet, locBuildsFromJournals, locCallsPopulate,
        worktypeBuildsFromJournals, worktypeCallsPopulate, worktypeOrderOK,
        salaryCallsPopulate,
      };
    });

    if (result.skip) return;
    if (!result.locNoOldRosterCompanySet)
      throw new Error('loadLocationStats() 仍殘留從整個 /students 集合建立公司清單的舊寫法（沙鹿等跨學期舊公司名稱會重新混入篩選清單）');
    if (!result.locBuildsFromJournals)
      throw new Error('loadLocationStats() 的公司清單未改成從目前日期範圍內的 journals 建立');
    if (!result.locCallsPopulate)
      throw new Error('loadLocationStats() 未呼叫 populateCompanyFilter(companies)');
    if (!result.worktypeBuildsFromJournals)
      throw new Error('loadWorkTypeStats() 未補上跟另外兩個統計一致的公司清單建立邏輯');
    if (!result.worktypeCallsPopulate)
      throw new Error('loadWorkTypeStats() 未呼叫 populateCompanyFilter(companies)，篩選清單仍會完全依賴地點/薪資統計哪個先跑完');
    if (!result.worktypeOrderOK)
      throw new Error('loadWorkTypeStats() 的 populateCompanyFilter() 沒有寫在 getSelectedCompanies() 之前，篩選清單刷新的時機不對');
    if (!result.salaryCallsPopulate)
      throw new Error('loadSalaryStats() 未呼叫 populateCompanyFilter(companies)');
  });

  await test('T-SEC-45 loadLocationStats()／loadWorkTypeStats()／fetchJournalsFromServer()／loadSalaryStats() 的名冊備援 studentMap／stuCompanyMap／stuInfoMap 皆改用「學期＋座號」當 key，不再用裸座號合併整個 /students 集合', async () => {
    // 背景：這四個函式建立「月記自己沒填 company/姓名時」的備援查詢表時，原本只用裸
    // 座號當 key（studentMap[sno] = d.data() 或 stuCompanyMap[sno] = ...），會把不同
    // 學期、同一個座號的多份 /students 文件互相覆蓋——即使 company 本身已是月記優先、
    // 只在真的缺資料時才會用到這份備援，裸座號合併仍可能讓備援值跨學期撈到不相干的
    // 舊資料（例如座號被重新分配給別的學生）。修法比照 exportAllStatsExcel() 既有的
    // studentMap[`${s.semester}-${s.seatNo}`] 寫法，改用「學期＋座號」當 key；找不到
    // semester 的舊格式文件（學期前綴架構上線之前）無法安全歸類，不納入這份備援 map。
    // 2026-07-23 補齊第四處：loadSalaryStats() 自己的 stuCompanyMap／stuInfoMap（先前
    // 三處已改，這處使用者確認範圍才一併補上，變數名不同（stuCompanyMap／stuInfoMap
    // 而非 studentMap），連帶要求 getJournalCompany() 讀取時也同步改用學期＋座號 key，
    // 否則不論其他三處建 map 的方式再正確，透過 getJournalCompany() 讀取這份 map 的
    // 呼叫端（loadSalaryStats() 本身與 renderSalaryAlerts()）一樣會查不到、退回舊行為。
    const result = await page.evaluate(() => {
      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const locFnStr = (typeof loadLocationStats === 'function') ? codeOnly(loadLocationStats.toString()) : '';
      const worktypeFnStr = (typeof loadWorkTypeStats === 'function') ? codeOnly(loadWorkTypeStats.toString()) : '';
      const fetchFnStr = (typeof fetchJournalsFromServer === 'function') ? codeOnly(fetchJournalsFromServer.toString()) : '';
      const salaryFnStr = (typeof loadSalaryStats === 'function') ? codeOnly(loadSalaryStats.toString()) : '';
      const getCompanyFnStr = (typeof getJournalCompany === 'function') ? codeOnly(getJournalCompany.toString()) : '';
      if (!locFnStr || !worktypeFnStr || !fetchFnStr || !salaryFnStr || !getCompanyFnStr) return { skip: true };

      const check = (fnStr) => ({
        writesSemesterScoped: /studentMap\[`\$\{sem\}-\$\{sno\}`\]\s*=/.test(fnStr),
        noBareSeatNoWrite: !/studentMap\[sno\]\s*=\s*d\.data\(\)/.test(fnStr),
      });

      const loc = check(locFnStr);
      const worktype = check(worktypeFnStr);
      const fetchJ = check(fetchFnStr);

      const locReadsSemesterScoped = /studentMap\[`\$\{data\.semester\}-\$\{data\.seatNo\}`\]/.test(locFnStr);
      const worktypeReadsSemesterScoped = /studentMap\[`\$\{j\.semester\}-\$\{j\.seatNo\}`\]/.test(worktypeFnStr);
      const fetchReadsSemesterScoped = /studentMap\[`\$\{j\.semester\}-\$\{j\.seatNo\}`\]/.test(fetchFnStr);

      // loadSalaryStats() 用的是 stuCompanyMap／stuInfoMap，變數名跟另外三處不同，
      // 分開檢查；寫入是 `${sem}-${sno}` 複合 key，且不再出現舊的裸座號寫法。
      const salaryWritesSemesterScoped =
        /stuCompanyMap\[`\$\{sem\}-\$\{sno\}`\]\s*=/.test(salaryFnStr) &&
        /stuInfoMap\[`\$\{sem\}-\$\{sno\}`\]\s*=/.test(salaryFnStr);
      const salaryNoBareSeatNoWrite =
        !/stuCompanyMap\[sno\]\s*=/.test(salaryFnStr) &&
        !/stuInfoMap\[sno\]\s*=/.test(salaryFnStr);
      const salaryReadsSemesterScopedInfoMap = /stuInfoMap\[`\$\{j\.semester\}-\$\{j\.seatNo\}`\]/.test(salaryFnStr);
      // getJournalCompany() 本身讀 stuCompanyMap 也要改成學期＋座號 key，否則
      // loadSalaryStats()／renderSalaryAlerts() 兩個呼叫端都會查不到剛剛存進去的值。
      const getCompanyReadsSemesterScoped = /stuCompanyMap\[`\$\{j\.semester\}-\$\{j\.seatNo\}`\]/.test(getCompanyFnStr);
      const getCompanyNoOldBareRead = !/stuCompanyMap\[j\.seatNo\]/.test(getCompanyFnStr);

      return {
        skip: false,
        loc, worktype, fetchJ,
        locReadsSemesterScoped, worktypeReadsSemesterScoped, fetchReadsSemesterScoped,
        salaryWritesSemesterScoped, salaryNoBareSeatNoWrite, salaryReadsSemesterScopedInfoMap,
        getCompanyReadsSemesterScoped, getCompanyNoOldBareRead,
      };
    });

    if (result.skip) return;
    if (!result.loc.writesSemesterScoped || !result.loc.noBareSeatNoWrite)
      throw new Error('loadLocationStats() 的 studentMap 仍用裸座號當 key，未改成學期＋座號範圍');
    if (!result.worktype.writesSemesterScoped || !result.worktype.noBareSeatNoWrite)
      throw new Error('loadWorkTypeStats() 的 studentMap 仍用裸座號當 key，未改成學期＋座號範圍');
    if (!result.fetchJ.writesSemesterScoped || !result.fetchJ.noBareSeatNoWrite)
      throw new Error('fetchJournalsFromServer() 的 studentMap 仍用裸座號當 key，未改成學期＋座號範圍');
    if (!result.locReadsSemesterScoped)
      throw new Error('loadLocationStats() 下游讀取 studentMap 時未使用學期＋座號 key');
    if (!result.worktypeReadsSemesterScoped)
      throw new Error('loadWorkTypeStats() 下游讀取 studentMap 時未使用學期＋座號 key');
    if (!result.fetchReadsSemesterScoped)
      throw new Error('fetchJournalsFromServer() 下游讀取 studentMap 時未使用學期＋座號 key');
    if (!result.salaryWritesSemesterScoped || !result.salaryNoBareSeatNoWrite)
      throw new Error('loadSalaryStats() 的 stuCompanyMap／stuInfoMap 仍用裸座號當 key，未改成學期＋座號範圍');
    if (!result.salaryReadsSemesterScopedInfoMap)
      throw new Error('loadSalaryStats() 下游讀取 stuInfoMap 時未使用學期＋座號 key');
    if (!result.getCompanyReadsSemesterScoped || !result.getCompanyNoOldBareRead)
      throw new Error('getJournalCompany() 讀取 stuCompanyMap 時未改成學期＋座號 key，loadSalaryStats()／renderSalaryAlerts() 會查不到剛存進去的值');
  });

  await test('T-SEC-46 exportAllStatsExcel() 五處公司欄位皆改為「月記優先、名冊備援」，跟「統計總覽」三頁籤統一邏輯', async () => {
    // 背景：locationRows／salaryRows／salaryAlertRows「薪資缺漏」／companyAggMap
    // （各公司薪資分組）／companyWorktypeMap（各公司工作類型分組）原本都是
    // 「s.company || j.company」名冊優先，會讓已經換過公司的學生，Excel 匯出把整學期
    // 所有月記都算成名冊上「目前」登記的那一間，即使某些月記當時實際待的是別間公司
    // ——跟「統計總覽」三頁籤原本的 bug 是同一種問題。已確認統一改成月記優先，一次改
    // 5 處，這裡驗證兩種寫法各自的出現次數，並確認舊的名冊優先寫法不再殘留。
    const result = await page.evaluate(() => {
      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const fnStr = (typeof exportAllStatsExcel === 'function') ? codeOnly(exportAllStatsExcel.toString()) : '';
      if (!fnStr) return { skip: true };

      // locationRows／salaryRows／salaryAlertRows「薪資缺漏」共 3 處：
      // 公司: sanitizeExcelCell(j.company || s.company || '')
      const journalFirstSimpleCount = (fnStr.match(/公司\s*:\s*sanitizeExcelCell\(j\.company \|\| s\.company \|\| ''\)/g) || []).length;
      // companyAggMap／companyWorktypeMap 分組 key 共 2 處：sanitizeExcelCell(j.company || (studentMap[...
      const journalFirstStudentMapCount = (fnStr.match(/sanitizeExcelCell\(j\.company \|\| \(studentMap\[/g) || []).length;
      // 舊的「名冊優先」寫法不應再出現在這個函式裡
      const noOldRosterFirstPattern =
        !/sanitizeExcelCell\(s\.company \|\| j\.company/.test(fnStr) &&
        !/sanitizeExcelCell\(\(studentMap\[[^\]]*\][^)]*\)\?\.company\)\s*\|\|\s*j\.company/.test(fnStr);

      return { skip: false, journalFirstSimpleCount, journalFirstStudentMapCount, noOldRosterFirstPattern };
    });

    if (result.skip) return;
    if (result.journalFirstSimpleCount < 3)
      throw new Error(`「公司: sanitizeExcelCell(j.company || s.company || '')」（月記優先）出現次數只有 ${result.journalFirstSimpleCount}（應為3：locationRows／salaryRows／salaryAlertRows 薪資缺漏），至少一處仍是名冊優先或退化`);
    if (result.journalFirstStudentMapCount < 2)
      throw new Error(`「sanitizeExcelCell(j.company || (studentMap[...）」（月記優先）出現次數只有 ${result.journalFirstStudentMapCount}（應為2：companyAggMap／companyWorktypeMap 分組），至少一處仍是名冊優先或退化`);
    if (!result.noOldRosterFirstPattern)
      throw new Error('exportAllStatsExcel() 仍殘留「s.company || j.company」名冊優先的舊寫法，跟「統計總覽」三頁籤的月記優先邏輯不一致');
  });

  await test('T-SEC-47 isJournalLate() 優先讀 entriesCompleteAt、缺欄位時退回用 submittedAt，且 isJournalComplete()／statusSymbolForJournal() 未被這次修改牽動', async () => {
    // 2026-07-25 新增。背景：2026-07-24 那輪「遲交」判斷修正——isJournalLate() 從直接用
    // submittedAt（月記第一次存檔時間）比對截止日，改成優先讀 entriesCompleteAt（篇數
    // 真正達到 minEntries 那一刻的時間），缺這個欄位時才退回用 submittedAt——當時
    // AI_CONTEXT.md 明確記載「本輪未新增自動化測試，列為已知缺口」。這條測試直接呼叫
    // isJournalLate()／statusSymbolForJournal() 本體帶合成資料驗證，不做原始碼字串比對。
    //
    // 驗證六項：
    //   caseA  entriesCompleteAt 有值且準時（即使 submittedAt 若被誤讀會判成遲交）→ 準時
    //   caseB  entriesCompleteAt 有值且遲交（即使 submittedAt 若被誤讀會判成準時）→ 遲交，
    //          這正是 2026-07-24 修法要解決的核心情境本身：學生7月準時先存一份篇數不足
    //          的月記（submittedAt=準時），8/1才真正補齊篇數（entriesCompleteAt=遲）
    //   caseC  entriesCompleteAt 為 null（例如篇數不足的文件，或這個功能上線前已達標的
    //          舊資料）→ 退回用 submittedAt 判斷，這裡準時
    //   caseD  entriesCompleteAt 欄位完全不存在（更貼近真實舊資料的形狀——Firestore
    //          文件本來就不會有從未寫過的欄位）→ 同樣退回用 submittedAt，這裡遲交
    //   caseE  端對端（statusSymbolForJournal()）：篇數已達標（2/2）、submittedAt準時、
    //          entriesCompleteAt遲交 → 應顯示▲，不是✓，重現目標情境本身
    //   caseF  篇數不足（1/2）、entriesCompleteAt 刻意塞一個很早的日期 → 應顯示△，不會
    //          被 isJournalLate() 讀到（isJournalComplete() 先擋下），驗證「entries不夠時
    //          偽造 entriesCompleteAt 沒有用」這件事本身沒有被意外破壞
    // 另外兩項回歸確認：isJournalComplete() 完全不提 entriesCompleteAt（沒有被這次修改
    // 誤觸），statusSymbolForJournal() 仍然是先呼叫 isJournalComplete() 才呼叫
    // isJournalLate()（順序沒有被調換，維持「篇數不夠時完全不看遲交判斷」的既有行為）。
    const result = await page.evaluate(() => {
      if (typeof isJournalLate !== 'function' || typeof statusSymbolForJournal !== 'function' || typeof isJournalComplete !== 'function') {
        return { skip: true };
      }
      const deadlineMap = { '115-1-7': { minEntries: 2, closeDate: '2026-07-31' } };

      const caseA = isJournalLate({
        semester: '115-1', month: 7,
        submittedAt: '2026-08-10T00:00:00',
        entriesCompleteAt: '2026-07-20T00:00:00',
      }, deadlineMap);

      const caseB = isJournalLate({
        semester: '115-1', month: 7,
        submittedAt: '2026-07-10T00:00:00',
        entriesCompleteAt: '2026-08-01T00:00:00',
      }, deadlineMap);

      const caseC = isJournalLate({
        semester: '115-1', month: 7,
        submittedAt: '2026-07-10T00:00:00',
        entriesCompleteAt: null,
      }, deadlineMap);

      const caseD = isJournalLate({
        semester: '115-1', month: 7,
        submittedAt: '2026-08-15T00:00:00',
      }, deadlineMap);

      const caseE = statusSymbolForJournal({
        semester: '115-1', month: 7,
        entries: [{}, {}],
        submittedAt: '2026-07-10T00:00:00',
        entriesCompleteAt: '2026-08-01T00:00:00',
      }, deadlineMap);

      const caseF = statusSymbolForJournal({
        semester: '115-1', month: 7,
        entries: [{}],
        submittedAt: '2026-07-10T00:00:00',
        entriesCompleteAt: '2026-01-01T00:00:00',
      }, deadlineMap);

      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const isJournalCompleteUntouched = !codeOnly(isJournalComplete.toString()).includes('entriesCompleteAt');
      const statusFnCode = codeOnly(statusSymbolForJournal.toString());
      const completeCallIdx = statusFnCode.indexOf('isJournalComplete(');
      const lateCallIdx = statusFnCode.indexOf('isJournalLate(');
      const completeCheckedBeforeLate = completeCallIdx !== -1 && lateCallIdx !== -1 && completeCallIdx < lateCallIdx;

      return {
        skip: false,
        caseA, caseB, caseC, caseD, caseE, caseF,
        isJournalCompleteUntouched, completeCheckedBeforeLate,
      };
    });

    if (result.skip) return;
    if (result.caseA !== false)
      throw new Error(`情境A（entriesCompleteAt準時，submittedAt若誤讀會判遲交）應為準時(false)，實際得到 ${result.caseA}——代表函式沒有優先讀 entriesCompleteAt`);
    if (result.caseB !== true)
      throw new Error(`情境B（entriesCompleteAt遲交，submittedAt若誤讀會判準時）應為遲交(true)，實際得到 ${result.caseB}——這正是2026-07-24修法要解決的核心情境，若此測試失敗代表修法可能已被還原`);
    if (result.caseC !== false)
      throw new Error(`情境C（entriesCompleteAt為null，退回submittedAt準時）應為準時(false)，實際得到 ${result.caseC}`);
    if (result.caseD !== true)
      throw new Error(`情境D（entriesCompleteAt欄位不存在，退回submittedAt遲交）應為遲交(true)，實際得到 ${result.caseD}`);
    if (result.caseE !== '▲')
      throw new Error(`情境E（端對端：篇數達標、entriesCompleteAt遲交）應顯示▲，實際得到 ${result.caseE}`);
    if (result.caseF !== '△')
      throw new Error(`情境F（篇數不足、entriesCompleteAt偽造成很早的日期）應顯示△不受影響，實際得到 ${result.caseF}——若不是△代表 isJournalComplete() 的擋關失效了`);
    if (!result.isJournalCompleteUntouched)
      throw new Error('isJournalComplete() 不應提到 entriesCompleteAt，這次修改理當只動 isJournalLate() 本身');
    if (!result.completeCheckedBeforeLate)
      throw new Error('statusSymbolForJournal() 應先呼叫 isJournalComplete() 才呼叫 isJournalLate()，順序被調換的話「篇數不夠時完全不看遲交判斷」這個既有行為會被破壞');
  });

  await test('T-SEC-48 老師端完整支援多張薪資單：新舊資料相容、快取排除 Base64、按需載入/卡片/PDF 均遍歷 salaryPhotos', async () => {
    const result = await page.evaluate(() => {
      const onDemandFn = (typeof loadSalaryPhotoOnDemand === 'function') ? loadSalaryPhotoOnDemand.toString() : '';
      const cacheFn = (typeof saveJournalsToCache === 'function') ? saveJournalsToCache.toString() : '';
      const cardFn = (typeof renderJournalCard === 'function') ? renderJournalCard.toString() : '';
      const pdfFn = (typeof preparePdfJournalImages === 'function') ? preparePdfJournalImages.toString() : '';
      if (!onDemandFn || !cacheFn || !cardFn || !pdfFn || typeof getJournalSalaryPhotos !== 'function' || typeof renderSalaryPhotosHtml !== 'function') return { skip: true };

      const newFormat = getJournalSalaryPhotos({ salaryPhotos: ['first', '', 42, 'second'] });
      const legacyFormat = getJournalSalaryPhotos({ salaryPhoto: 'legacy' });
      const html = renderSalaryPhotosHtml({ salaryPhotos: ['first', 'second'] });

      return {
        skip: false,
        newFormat: JSON.stringify(newFormat) === JSON.stringify(['first', 'second']),
        legacyFormat: JSON.stringify(legacyFormat) === JSON.stringify(['legacy']),
        displayAll: html.includes('薪資單（2 張）') && (html.match(/class="entry-photo"/g) || []).length === 2,
        cacheRemovesBoth: /const\s*\{\s*salaryPhoto\s*,\s*salaryPhotos\s*,\s*\.\.\.rest\s*\}\s*=\s*j/.test(cacheFn) && cacheFn.includes('salaryPhotoCount: photos.length'),
        onDemandReadsArray: onDemandFn.includes('getJournalSalaryPhotos(snap.data())') && onDemandFn.includes('salaryPhotos.map') && onDemandFn.includes('escapeHtml'),
        cardReadsArray: cardFn.includes('getJournalSalaryPhotos(j).length') && cardFn.includes('renderSalaryPhotosHtml(j)'),
        pdfReadsArray: pdfFn.includes('getJournalSalaryPhotos(j).map(imageToDataUrl)') && pdfFn.includes('_pdfSalaryPhotos'),
      };
    });
    if (result.skip) return;
    if (!result.newFormat || !result.legacyFormat) throw new Error('老師端 getJournalSalaryPhotos() 未同時相容 salaryPhotos 新格式與 salaryPhoto 舊格式');
    if (!result.displayAll) throw new Error('老師端月記卡片未顯示所有薪資單照片或未顯示正確張數');
    if (!result.cacheRemovesBoth) throw new Error('老師端 localStorage 快取未同時排除 salaryPhoto 與 salaryPhotos Base64，可能造成 QuotaExceededError');
    if (!result.onDemandReadsArray) throw new Error('老師端按需載入薪資單沒有讀取所有 salaryPhotos，或圖片 src 未經 escapeHtml');
    if (!result.cardReadsArray) throw new Error('老師端月記卡片沒有改用多張薪資單渲染邏輯');
    if (!result.pdfReadsArray) throw new Error('老師端 PDF 匯出沒有遍歷所有薪資單照片');
  });

  await test('T-SEC-49 deleteStudent()／單筆刪月記／批次刪月記皆改為需輸入姓名或 DELETE {筆數} 才能刪除，不符合時不執行刪除', async () => {
    const result = await page.evaluate(() => {
      const delStuFn = (typeof deleteStudent === 'function') ? deleteStudent.toString() : '';
      const singleFn = (typeof confirmDeleteJournal === 'function') ? confirmDeleteJournal.toString() : '';
      const batchFn = (typeof confirmTeacherBatchDelete === 'function') ? confirmTeacherBatchDelete.toString() : '';
      if (!delStuFn || !singleFn || !batchFn) return { skip: true };

      // deleteStudent()：原本是 confirm()，現在改成單一 prompt()，把警告文字與姓名輸入
      // 要求合併在同一段；確認舊的 confirm() 寫法真的不在了（regression check），且
      // 「truthy 才繼續」的判斷改成「打的字必須完全等於姓名」
      const delStuHasPrompt = /const typed = prompt\(`/.test(delStuFn);
      const delStuAsksName = delStuFn.includes('請輸入該生姓名');
      const delStuHasCheck = /if \(typed !== name\) return toast\('已取消刪除', 'info'\);/.test(delStuFn);
      const delStuNoOldConfirm = !delStuFn.includes('if (!confirm(');

      // 單筆刪月記（老師端呼叫端本來就有帶 studentName 參數，這裡跟 student.html 不同，
      // 直接使用參數即可，不需要像 student.html 那樣改用 currentUser?.name）
      const singleHasRequiredText = /const requiredText = studentName \|\| '';/.test(singleFn);
      const singleHasCheck = /if \(\(inputEl\?\.value \|\| ''\) !== requiredText\)/.test(singleFn);
      const singleCheckIdx = singleFn.indexOf("if ((inputEl?.value || '') !== requiredText)");
      const singleExecuteIdx = singleFn.indexOf('executeDeleteJournal(seatNo, semester, month, isTeacher)');
      const singleOrderOK = singleCheckIdx !== -1 && singleExecuteIdx !== -1 && singleExecuteIdx > singleCheckIdx;

      const batchHasRequiredText = /const requiredText = `DELETE \$\{journals\.length\}`;/.test(batchFn);
      const batchHasCheck = /if \(\(inputEl\?\.value \|\| ''\) !== requiredText\)/.test(batchFn);
      const batchCheckIdx = batchFn.indexOf("if ((inputEl?.value || '') !== requiredText)");
      const batchExecuteIdx = batchFn.indexOf('executeTeacherBatchDelete(journals)');
      const batchOrderOK = batchCheckIdx !== -1 && batchExecuteIdx !== -1 && batchExecuteIdx > batchCheckIdx;

      const domElementsExist = !!document.getElementById('delete-journal-confirm-input')
        && !!document.getElementById('delete-journal-confirm-hint')
        && !!document.getElementById('t-batch-delete-confirm-input')
        && !!document.getElementById('t-batch-delete-confirm-hint');

      return {
        skip: false,
        delStuHasPrompt, delStuAsksName, delStuHasCheck, delStuNoOldConfirm,
        singleHasRequiredText, singleHasCheck, singleOrderOK,
        batchHasRequiredText, batchHasCheck, batchOrderOK,
        domElementsExist,
      };
    });
    if (result.skip) return;
    if (!result.delStuHasPrompt || !result.delStuNoOldConfirm) throw new Error('deleteStudent() 沒有改成單一 prompt()，可能還停在舊版 confirm() 或寫法退化');
    if (!result.delStuAsksName) throw new Error('deleteStudent() 的 prompt 文字沒有要求輸入該生姓名');
    if (!result.delStuHasCheck) throw new Error('deleteStudent() 缺少「輸入需完全等於姓名」的檢查，可能退化成只要有輸入就放行');
    if (!result.singleHasRequiredText) throw new Error('confirmDeleteJournal() 缺少 requiredText = studentName 的姓名輸入要求');
    if (!result.singleHasCheck) throw new Error('confirmDeleteJournal() 缺少輸入不符時的檢查');
    if (!result.singleOrderOK) throw new Error('confirmDeleteJournal() 的刪除呼叫沒有被輸入驗證正確保護，可能不驗證就直接執行刪除');
    if (!result.batchHasRequiredText) throw new Error('confirmTeacherBatchDelete() 缺少 requiredText = `DELETE {筆數}` 的輸入要求');
    if (!result.batchHasCheck) throw new Error('confirmTeacherBatchDelete() 缺少輸入不符時的檢查');
    if (!result.batchOrderOK) throw new Error('confirmTeacherBatchDelete() 的刪除呼叫沒有被輸入驗證正確保護，可能不驗證就直接執行刪除');
    if (!result.domElementsExist) throw new Error('刪除確認 Modal 缺少對應的輸入框或提示文字 DOM 元素');
  });

  await test('T-SEC-50 computeSalaryMissingGroups()／renderSalaryMissingGroupedHtml() 依西元年月正確分組並由新到舊排序（不同學年同一個月份數字不會被混在一起），renderSalaryAlerts() 已改呼叫這兩個共用函式並把「薪資缺漏」拆成獨立整行卡片、排在最上層', async () => {
    // 背景：2026-08-11 新增「薪資缺漏依月份分組＋複製」功能，同日第二輪調整又把排序方向
    // 從「舊到新」改成「新到舊」（老師通常最關心最近一次的繳交狀況），並把「薪資缺漏」
    // 從4欄網格最下方搬到最上層獨立整行（見 AI_CONTEXT.md）。查詢區間常常橫跨不同學年
    // （例如查一整學年），computeSalaryMissingGroups() 換算真正的西元年月（沿用
    // getTeacherJournalMonthRangeLabel() 既有公式：第1學期7~12月為當年、1月為隔年；
    // 第2學期2~6月皆隔年）當分組鍵，避免不同學年的同一個月份數字被誤合併。這裡直接呼叫
    // 真正的函式驗證行為，而非只做原始碼比對。
    const result = await page.evaluate(() => {
      if (typeof computeSalaryMissingGroups !== 'function' || typeof renderSalaryMissingGroupedHtml !== 'function')
        return { skip: true };

      // 5筆分屬4個不同的西元年月，其中114-1的7月跟115-1的7月刻意都是「7月」但差一年，
      // 驗證不會被誤合併成同一組；115-1的1月（第1學期1月跨年）跟115-2的3月（第2學期
      // 全部隔年）也刻意排進來驗證「學期+月份→西元年月」的換算公式套用正確；115-1的7月
      // 故意放2筆（座號01、03），驗證組內仍依座號排序。
      const missingSalary = [
        { seatNo: '05', studentName: '學生A', semester: '115-2', month: 3 },  // → 2027-03（最新）
        { seatNo: '02', studentName: '學生B', semester: '114-1', month: 7 },  // → 2025-07（最舊）
        { seatNo: '07', studentName: '學生C', semester: '115-1', month: 1 },  // → 2027-01（1月跨年）
        { seatNo: '03', studentName: '學生D', semester: '115-1', month: 7 },  // → 2026-07
        { seatNo: '01', studentName: '學生E', semester: '115-1', month: 7 },  // → 2026-07（跟上面同組）
      ];
      const groups = computeSalaryMissingGroups(missingSalary, {});
      const keys = groups.map(g => g.key);
      const notMerged = groups.length === 4; // 114-1的7月跟115-1的7月沒有被誤合併成同一組
      // 2026-08-11（第二輪）：由新到舊排序，2027-03（最新）排最前，2025-07（最舊）排最後
      const chronoOrderNewToOld = JSON.stringify(keys) === JSON.stringify(['2027-03', '2027-01', '2026-07', '2025-07']);
      const julyGroup = groups.find(g => g.key === '2026-07');
      const intraGroupSorted = !!julyGroup && julyGroup.students.map(s => s.sno).join(',') === '01,03';

      const html = renderSalaryMissingGroupedHtml(groups);
      const hasGroupClass = html.includes('class="salary-missing-group"');
      const hasMonthHeader = html.includes('📅 115-1　7月（2筆）');
      // 每組標題已經有「學期 月份」，項目本身不應再重複顯示同樣的文字，只留公司名稱
      // （這裡的 company 全部沒有給值，getJournalCompany() 會 fallback 成「未填寫」）
      const hasCompanyOnlyNote = html.includes('<div class="salary-alert-note">未填寫</div>');

      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const alertsFnStr = (typeof renderSalaryAlerts === 'function') ? codeOnly(renderSalaryAlerts.toString()) : '';
      const usesComputeGroups = /computeSalaryMissingGroups\(\s*missingSalary\s*,\s*stuCompanyMap\s*\)/.test(alertsFnStr);
      const usesRenderGrouped = /renderSalaryMissingGroupedHtml\(\s*missingSalaryGroups\s*\)/.test(alertsFnStr);
      const exposesForCopy = /window\._salaryMissingGroups\s*=\s*missingSalaryGroups/.test(alertsFnStr);
      // 2026-08-15 修正：「薪資缺漏」與「薪資單尚未上傳」合併成一個箱子、內部拆成左右
      // 兩個各自上色的面板後，外層箱子本身改用中性樣式（不再套用 warn 琥珀色，理由是
      // 避免外層琥珀色跟右側面板的紫色衝突），cls 從 'warn full-width' 變成單純
      // 'full-width'——這裡原本鎖定 'warn full-width' 的字面比對已經跟不上這次合法的
      // 重構，改成只驗證真正關鍵的部分（still full-width，不再要求一定要 warn）。
      const hasFullWidthClass = /cls:\s*'full-width'/.test(alertsFnStr);
      const hasCopyButton = /onclick="copySalaryMissingList\(\)"/.test(alertsFnStr);
      const oldFnGone = !/function\s+missingItems/.test(alertsFnStr);

      // 2026-08-11（第二輪）：「薪資缺漏」應排在 boxes 陣列最前面（畫面上獨立整行、排
      // 最上層），不是原本（第一輪）排在最後面。
      // 2026-08-15 修正：box 標題同一輪合併調整為「薪資缺漏／薪資單尚未上傳」，不再是
      // 單純的「薪資缺漏」四個字，故比對字串拿掉收尾引號改成前綴比對（避免完整字串比對
      // 因為標題多了「／薪資單尚未上傳」而永遠比對不到，跟 hasFullWidthClass 是同一輪
      // 合併造成的同一類「測試鎖定舊字面值、沒跟著合法重構更新」問題）。
      const missingIdx = alertsFnStr.indexOf(`title:'薪資缺漏`);
      const lowIdx = alertsFnStr.indexOf(`title:'低於平均`);
      const gapIdx = alertsFnStr.indexOf(`title:'公司內部落差'`);
      const highIdx = alertsFnStr.indexOf(`title:'高於平均`);
      const missingFirst = missingIdx !== -1 && lowIdx !== -1 && gapIdx !== -1 && highIdx !== -1
        && missingIdx < lowIdx && missingIdx < gapIdx && missingIdx < highIdx;

      return {
        skip: false, notMerged, chronoOrderNewToOld, intraGroupSorted, hasGroupClass, hasMonthHeader,
        hasCompanyOnlyNote, usesComputeGroups, usesRenderGrouped, exposesForCopy,
        hasFullWidthClass, hasCopyButton, oldFnGone, missingFirst, keys,
      };
    });

    if (result.skip) return;
    if (!result.notMerged)
      throw new Error(`不同學年同一個月份數字被誤合併成同一組，實際分組數：${JSON.stringify(result.keys)}`);
    if (!result.chronoOrderNewToOld)
      throw new Error(`分組排序不是「由新到舊」，實際順序：${JSON.stringify(result.keys)}`);
    if (!result.intraGroupSorted)
      throw new Error('同一組內的座號未依座號排序');
    if (!result.hasGroupClass)
      throw new Error('renderSalaryMissingGroupedHtml() 輸出缺少 salary-missing-group 分組容器（分隔線樣式依賴這個 class）');
    if (!result.hasMonthHeader)
      throw new Error('renderSalaryMissingGroupedHtml() 輸出缺少「📅 115-1　7月（2筆）」這種月份標題列');
    if (!result.hasCompanyOnlyNote)
      throw new Error('renderSalaryMissingGroupedHtml() 每筆項目的備註未正確只顯示公司名稱');
    if (!result.usesComputeGroups)
      throw new Error('renderSalaryAlerts() 未呼叫 computeSalaryMissingGroups() 計算薪資缺漏分組');
    if (!result.usesRenderGrouped)
      throw new Error('renderSalaryAlerts() 未呼叫 renderSalaryMissingGroupedHtml() 渲染薪資缺漏清單');
    if (!result.exposesForCopy)
      throw new Error('renderSalaryAlerts() 未把分組結果存進 window._salaryMissingGroups，copySalaryMissingList() 會拿不到資料');
    if (!result.hasFullWidthClass)
      throw new Error('「薪資缺漏」box 未套用 full-width class，應獨立成整行卡片而非跟其他3個清單並排');
    if (!result.hasCopyButton)
      throw new Error('renderSalaryAlerts() 的薪資缺漏標題列缺少複製按鈕（onclick="copySalaryMissingList()"）');
    if (!result.oldFnGone)
      throw new Error('舊的 missingItems() 內部函式仍殘留在 renderSalaryAlerts() 裡，應已被 computeSalaryMissingGroups()／renderSalaryMissingGroupedHtml() 取代');
    if (!result.missingFirst)
      throw new Error('「薪資缺漏」在 boxes 陣列裡未排在最前面（應獨立整行排最上層，下方依序才是公司內部落差／低於平均20%／高於平均30%）');
  });

  await test('T-SEC-51 copySalaryMissingList() 複製到剪貼簿的文字只有座號、不含姓名，依 window._salaryMissingGroups 既有順序分組（新到舊），且複製範圍下拉選單可篩選單一月份', async () => {
    // 背景：比照「已逾期未達標」的 copyOverdueList()，但薪資缺漏沒有「已交X篇」這種
    // 逐筆註記（只有「未填」二元狀態），複製格式因此更精簡——每個座號各自一行，不附
    // 任何註記。複製文字的月份區塊順序直接沿用 window._salaryMissingGroups 本身的順序
    // （2026-08-11 第二輪起改成新到舊），這裡刻意不重新排序，驗證 copySalaryMissingList()
    // 沒有自己另外排序、真的是「共用同一份已排序好的資料」（見 computeSalaryMissingGroups()
    // 與 copySalaryMissingList() 上方註解），排序正確性本身由 T-SEC-50 覆蓋。
    const hasFn = await page.evaluate(() => typeof copySalaryMissingList === 'function');
    if (!hasFn) return;

    const result = await page.evaluate(async () => {
      // 暫時插入一個獨立的 <select id="salary-missing-copy-scope">，不依賴「薪資統計」
      // 頁籤是否已經跑過真實查詢、渲染出真正的下拉選單——測試結束後會移除，不影響頁面
      // 其他部分。
      const sel = document.createElement('select');
      sel.id = 'salary-missing-copy-scope';
      const optAll = document.createElement('option'); optAll.value = 'all';
      const optJuly = document.createElement('option'); optJuly.value = '2026-07';
      sel.appendChild(optAll); sel.appendChild(optJuly);
      document.body.appendChild(sel);

      // 刻意已經是「新到舊」順序（8月在前、7月在後），驗證 copySalaryMissingList() 只是
      // 忠實依序輸出，沒有自己另外排序。
      window._salaryMissingGroups = [
        { key: '2026-08', year: 2026, month: 8, semester: '115-1', students: [
          { sno: '12', name: '測試學生丙', company: 'C公司' },
        ]},
        { key: '2026-07', year: 2026, month: 7, semester: '115-1', students: [
          { sno: '01', name: '測試學生甲', company: 'A公司' },
          { sno: '03', name: '測試學生乙', company: 'B公司' },
        ]},
      ];

      const originalWriteText = navigator.clipboard.writeText.bind(navigator.clipboard);
      const captured = [];
      navigator.clipboard.writeText = (text) => { captured.push(text); return Promise.resolve(); };

      try {
        sel.value = 'all';
        await copySalaryMissingList();
        sel.value = '2026-07';
        await copySalaryMissingList();
      } finally {
        navigator.clipboard.writeText = originalWriteText;
        sel.remove();
      }

      return { all: captured[0] || '', julyOnly: captured[1] || '' };
    });

    if (!result.all)
      throw new Error('copySalaryMissingList() 選「全部」時沒有呼叫 navigator.clipboard.writeText()');
    if (result.all.includes('測試學生甲') || result.all.includes('測試學生乙') || result.all.includes('測試學生丙'))
      throw new Error('複製出來的文字仍包含姓名，未依需求只保留座號');
    if (!result.all.includes('01') || !result.all.includes('03') || !result.all.includes('12'))
      throw new Error('複製範圍「全部」時，複製出來的文字未包含所有月份的座號');
    if (!result.all.includes('115-1　7月') || !result.all.includes('115-1　8月'))
      throw new Error('複製出來的文字缺少月份分組標題（【學期　月份】）');
    if (result.all.indexOf('115-1　8月') > result.all.indexOf('115-1　7月'))
      throw new Error('複製文字的月份區塊順序沒有依照 window._salaryMissingGroups 既有順序（8月應排在7月之前）');

    if (!result.julyOnly)
      throw new Error('copySalaryMissingList() 選特定月份時沒有呼叫 navigator.clipboard.writeText()');
    if (!result.julyOnly.includes('01') || !result.julyOnly.includes('03'))
      throw new Error('只複製 2026-07 時，遺失該月份的座號');
    if (result.julyOnly.includes('12'))
      throw new Error('複製範圍選了「只複製 2026-07」，但複製出來的文字仍包含 8 月的座號 12，範圍篩選未生效');
  });

  await test('T-SEC-52 isJournalLate() 優先讀 entriesFirstCompleteAt，缺欄位時退回 entriesCompleteAt，再缺才退回 submittedAt，且 isJournalComplete()／statusSymbolForJournal() 未被這次修改牽動', async () => {
    // 2026-08-17 新增。背景：使用者提問「7月準時寫滿2篇，8月刪掉其中一篇後續補寫回，是否
    // 會被標記遲交」，追查後確認 entriesCompleteAt 存在邊界案例——只看「這次存檔前後」有
    // 沒有跨過門檻，被「先達標→篇數掉回不足→又補回達標」誤判成剛好跨過門檻，把最早達標
    // 時間往後推移到補寫當下（可能已逾期）。修法：student.html 新增獨立欄位
    // entriesFirstCompleteAt（歷史最早達標時間，一旦有值不可逆保留，見 S-SEC-44／45），
    // isJournalLate() 這裡同步改成三層 fallback：entriesFirstCompleteAt || entriesCompleteAt
    // || submittedAt。直接呼叫 isJournalLate()／statusSymbolForJournal() 本體帶合成資料
    // 驗證，不做原始碼字串比對，寫法比照 T-SEC-47。
    //
    // 驗證七項：
    //   caseA  entriesFirstCompleteAt 準時，entriesCompleteAt／submittedAt 皆遲交（若被
    //          誤讀會判成遲交）→ 準時，證明新欄位優先於「兩者」
    //   caseB  使用者回報的核心 bug 情境本身：entriesFirstCompleteAt=7月（準時），
    //          entriesCompleteAt=8月（這正是舊版 computeEntriesCompleteAt() 在「先達標→
    //          掉回不足→補回達標」情境下會算出的錯誤值）→ 準時，重現並驗證這次回報的
    //          bug 已修正
    //   caseC  entriesFirstCompleteAt 為 null，entriesCompleteAt 有值且遲交 → 退回讀
    //          entriesCompleteAt，這裡遲交（沿用 T-SEC-47 caseB 的既有 fallback 行為）
    //   caseD  entriesFirstCompleteAt／entriesCompleteAt 皆為 null → 退回用 submittedAt，
    //          這裡準時
    //   caseE  entriesFirstCompleteAt／entriesCompleteAt 兩個欄位皆完全不存在（更貼近真實
    //          舊資料的形狀——這個功能上線前的月記文件本來就不會有這兩個欄位）→ 同樣退回
    //          用 submittedAt，這裡遲交
    //   caseF  端對端反向驗證（statusSymbolForJournal()）：entriesFirstCompleteAt 遲交、
    //          entriesCompleteAt 反而準時 → 應顯示▲不是✓，證明優先序方向正確，不是兩個
    //          測試值剛好對稱造成誤判通過
    //   caseG  篇數不足（1/2）、entriesFirstCompleteAt 刻意塞一個很早的日期 → 應顯示△，
    //          不會被 isJournalLate() 讀到（isJournalComplete() 先擋下），驗證「entries
    //          不夠時偽造 entriesFirstCompleteAt 沒有用」
    // 另外兩項回歸確認（沿用 T-SEC-47 既有邏輯，重新驗證這次修改沒有牽動）：
    // isJournalComplete() 完全不提 entriesFirstCompleteAt／entriesCompleteAt，
    // statusSymbolForJournal() 仍先呼叫 isJournalComplete() 才呼叫 isJournalLate()。
    const result = await page.evaluate(() => {
      if (typeof isJournalLate !== 'function' || typeof statusSymbolForJournal !== 'function' || typeof isJournalComplete !== 'function') {
        return { skip: true };
      }
      const deadlineMap = { '115-1-7': { minEntries: 2, closeDate: '2026-07-31' } };

      const caseA = isJournalLate({
        semester: '115-1', month: 7,
        submittedAt: '2026-08-20T00:00:00',
        entriesCompleteAt: '2026-08-15T00:00:00',
        entriesFirstCompleteAt: '2026-07-20T00:00:00',
      }, deadlineMap);

      const caseB = isJournalLate({
        semester: '115-1', month: 7,
        submittedAt: '2026-07-10T00:00:00',
        entriesCompleteAt: '2026-08-06T00:00:00',
        entriesFirstCompleteAt: '2026-07-20T00:00:00',
      }, deadlineMap);

      const caseC = isJournalLate({
        semester: '115-1', month: 7,
        submittedAt: '2026-07-10T00:00:00',
        entriesCompleteAt: '2026-08-01T00:00:00',
        entriesFirstCompleteAt: null,
      }, deadlineMap);

      const caseD = isJournalLate({
        semester: '115-1', month: 7,
        submittedAt: '2026-07-10T00:00:00',
        entriesCompleteAt: null,
        entriesFirstCompleteAt: null,
      }, deadlineMap);

      const caseE = isJournalLate({
        semester: '115-1', month: 7,
        submittedAt: '2026-08-15T00:00:00',
      }, deadlineMap);

      const caseF = statusSymbolForJournal({
        semester: '115-1', month: 7,
        entries: [{}, {}],
        submittedAt: '2026-07-10T00:00:00',
        entriesCompleteAt: '2026-07-20T00:00:00',
        entriesFirstCompleteAt: '2026-08-01T00:00:00',
      }, deadlineMap);

      const caseG = statusSymbolForJournal({
        semester: '115-1', month: 7,
        entries: [{}],
        submittedAt: '2026-07-10T00:00:00',
        entriesFirstCompleteAt: '2026-01-01T00:00:00',
      }, deadlineMap);

      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const isJournalCompleteUntouched = !codeOnly(isJournalComplete.toString()).includes('entriesCompleteAt')
        && !codeOnly(isJournalComplete.toString()).includes('entriesFirstCompleteAt');
      const statusFnCode = codeOnly(statusSymbolForJournal.toString());
      const completeCallIdx = statusFnCode.indexOf('isJournalComplete(');
      const lateCallIdx = statusFnCode.indexOf('isJournalLate(');
      const completeCheckedBeforeLate = completeCallIdx !== -1 && lateCallIdx !== -1 && completeCallIdx < lateCallIdx;

      return {
        skip: false,
        caseA, caseB, caseC, caseD, caseE, caseF, caseG,
        isJournalCompleteUntouched, completeCheckedBeforeLate,
      };
    });

    if (result.skip) return;
    if (result.caseA !== false)
      throw new Error(`情境A（entriesFirstCompleteAt準時，其餘兩個欄位若誤讀皆會判遲交）應為準時(false)，實際得到 ${result.caseA}——代表函式沒有優先讀 entriesFirstCompleteAt`);
    if (result.caseB !== false)
      throw new Error(`情境B（使用者回報的核心bug情境：entriesFirstCompleteAt=7月準時，entriesCompleteAt=8月／這正是舊版計算邏輯在「先達標→掉回不足→補回達標」情境下的錯誤值）應為準時(false)，實際得到 ${result.caseB}——若此測試失敗代表這次修法可能已被還原，學生會被誤判遲交`);
    if (result.caseC !== true)
      throw new Error(`情境C（entriesFirstCompleteAt為null，退回entriesCompleteAt遲交）應為遲交(true)，實際得到 ${result.caseC}`);
    if (result.caseD !== false)
      throw new Error(`情境D（entriesFirstCompleteAt／entriesCompleteAt皆為null，退回submittedAt準時）應為準時(false)，實際得到 ${result.caseD}`);
    if (result.caseE !== true)
      throw new Error(`情境E（entriesFirstCompleteAt／entriesCompleteAt兩欄位皆不存在，退回submittedAt遲交）應為遲交(true)，實際得到 ${result.caseE}`);
    if (result.caseF !== '▲')
      throw new Error(`情境F（端對端反向驗證：entriesFirstCompleteAt遲交、entriesCompleteAt反而準時）應顯示▲，實際得到 ${result.caseF}——若不是▲，優先序方向可能反了`);
    if (result.caseG !== '△')
      throw new Error(`情境G（篇數不足、entriesFirstCompleteAt偽造成很早的日期）應顯示△不受影響，實際得到 ${result.caseG}——若不是△代表 isJournalComplete() 的擋關失效了`);
    if (!result.isJournalCompleteUntouched)
      throw new Error('isJournalComplete() 不應提到 entriesFirstCompleteAt／entriesCompleteAt，這次修改理當只動 isJournalLate() 本身');
    if (!result.completeCheckedBeforeLate)
      throw new Error('statusSymbolForJournal() 應先呼叫 isJournalComplete() 才呼叫 isJournalLate()，順序被調換的話「篇數不夠時完全不看遲交判斷」這個既有行為會被破壞');
  });

  await test('T-SEC-53 saveAllDeadlines() 加上 merge:true，且「只填最少篇數不填日期」的月份不再靜默略過（2026-08-19 截止日期設定覆蓋問題修復）', async () => {
    // 背景：BUG交接_截止日期設定覆蓋問題_2026-08-19.md 發現兩個問題——①setDoc() 原本沒有
    // merge:true，只要這次沒填某個欄位（例如只改日期沒重填最少篇數），該月既有的 minEntries
    // 會被整份覆蓋悄悄清空回預設值1，且無任何提示；②只填最少篇數不填日期的月份會被
    // `!openRaw && !closeRaw` 整月跳過，篇數修改完全沒存進去但畫面卻顯示存檔成功。使用者已
    // 用 Firebase Console + 網頁手動實測全部6個驗證步驟確認修復生效（2026-08-19，見修復報告
    // 第三節），這裡補上對應的靜態分析回歸測試，防止未來改動不小心把 merge:true 或
    // skippedNoDateMonths 邏輯改掉。跟 T-SEC-39（applyBatchMinEntries()）互補，不重複——
    // 那邊測的是「套用到畫面欄位」，這裡測的是「實際寫入 Firestore 時的覆蓋/略過邏輯」。
    const result = await page.evaluate(() => {
      if (typeof saveAllDeadlines !== 'function') return { skip: true };
      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const fnStr = codeOnly(saveAllDeadlines.toString());
      return {
        skip: false,
        hasMergeTrue: fnStr.includes('setDoc(') && /\{\s*merge\s*:\s*true\s*\}/.test(fnStr),
        fetchesExistingDeadlines: /getDocs\s*\(\s*collection\s*\(\s*db\s*,\s*['"]deadlines['"]\s*\)\s*\)/.test(fnStr),
        tracksSkippedMonths: fnStr.includes('skippedNoDateMonths'),
        checksExistingDatesBeforeMinOnlyMerge: fnStr.includes('existing.openDate') && fnStr.includes('existing.closeDate') && fnStr.includes('skippedNoDateMonths.push'),
        hasClearSkipToast: fnStr.includes('無法單獨儲存'),
        stillHasOldEmptyMonthSkip: /!openRaw\s*&&\s*!closeRaw/.test(fnStr),
      };
    });
    if (result.skip) return;
    if (!result.hasMergeTrue)
      throw new Error('saveAllDeadlines() 的 setDoc() 找不到 { merge: true }，可能又回到整份覆蓋，會讓只改日期沒重填最少篇數的月份，既有 minEntries 被悄悄清空回預設值1');
    if (!result.fetchesExistingDeadlines)
      throw new Error('saveAllDeadlines() 未讀取既有 deadlines 集合，無法判斷「只填最少篇數不填日期」的月份是否已有既有日期可安全 merge');
    if (!result.tracksSkippedMonths)
      throw new Error('saveAllDeadlines() 找不到 skippedNoDateMonths 追蹤變數，「從未設定過期限、只填篇數」的月份可能又變回靜默略過');
    if (!result.checksExistingDatesBeforeMinOnlyMerge)
      throw new Error('saveAllDeadlines() 未驗證既有資料是否同時有 openDate 與 closeDate 才允許只 merge 寫入 minEntries，可能誤判殘缺文件為「已有既有期限」');
    if (!result.hasClearSkipToast)
      throw new Error('saveAllDeadlines() 對「只填最少篇數但這個月從未設定過日期」的情況，找不到明確提示「無法單獨儲存」的文字，可能又變回靜默忽略');
    if (!result.stillHasOldEmptyMonthSkip)
      throw new Error('saveAllDeadlines() 找不到 `!openRaw && !closeRaw` 判斷式，「完全沒填任何東西的月份要整月跳過」這個既有行為可能被意外改掉');
  });

  await test('T-SEC-54 compressImageFile()／isLikelyBlankCanvas() 存在，且兩處呼叫端皆改用共用防護（2026-08-21 黑圖問題修復）', async () => {
    // 2026-08-21 新增。跟 student.html 同一天發現的「薪資單／工作照片壓縮後變黑圖」問題
    // 同一根本原因（見 修復報告_薪資單與工作照片壓縮後變黑圖問題_2026-08-21.md）——這裡
    // 是老師端上傳學生大頭照（單筆 handleStudentPhotoSelect()／批次 batchImportPhotos()）
    // 用的獨立一份 compressImageFile()，跟 student.html 同名但完全獨立（各自內嵌
    // <script>，互不 import），此次一併套用同一套修法。這裡不驗證黑圖 bug 有沒有重現
    // （那需要真的讓瀏覽器 drawImage() 失敗，測試環境重現不了），而是釘住「未來重構/
    // 還原不會不小心讓函式退回原本無防護的 <img>.onload 直接 drawImage() 寫法」，避免
    // 黑圖漏洞無聲無息地原地重現，比照姊妹檔 student_test.js 的 S-SEC-47。
    // 刻意驗證的失敗處理方式是「退回原始檔案、不 reject」而非 student.html 的
    // 「reject 要求使用者重新選擇」——這裡輸出直接上傳 Cloudinary，沒有 student.html
    // salaryPhotos 陣列受 Firestore 650,000 字元總量上限的顧慮，兩邊刻意選擇不同的
    // 失敗處理設計，見 teacher.html compressImageFile() 上方註解完整理由。
    const result = await page.evaluate(() => {
      const hasFns = typeof compressImageFile === 'function' && typeof isLikelyBlankCanvas === 'function';
      if (!hasFns) return { skip: true };

      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const compressFnStr = codeOnly(compressImageFile.toString());
      const uploadFnStr = (typeof handleStudentPhotoSelect === 'function') ? codeOnly(handleStudentPhotoSelect.toString()) : '';
      const batchFnStr = (typeof batchImportPhotos === 'function') ? codeOnly(batchImportPhotos.toString()) : '';
      if (!uploadFnStr || !batchFnStr) return { skip: true };

      // 疑似黑圖偵測到之後，緊接著的處理方式應該是「退回原始檔案」而不是拋出錯誤——
      // 只在 isLikelyBlankCanvas() 呼叫點之後的一小段範圍內檢查，避免命中檔案別處
      // 無關的 return file / throw 字樣（陷阱19：避免全函式寬鬆搜尋誤判）。
      const blankIdx = compressFnStr.indexOf('isLikelyBlankCanvas(ctx, w, h)');
      const afterBlank = blankIdx === -1 ? '' : compressFnStr.slice(blankIdx, blankIdx + 200);

      return {
        skip: false,
        // createImageBitmap 是優先解碼路徑（修法①），isLikelyBlankCanvas() 是黑圖偵測
        // 保險網（修法②）——兩者缺一都代表這次修復的核心防線被拿掉了。
        usesCreateImageBitmap: /createImageBitmap\s*\(/.test(compressFnStr),
        callsBlankCheck: /isLikelyBlankCanvas\s*\(/.test(compressFnStr),
        // 兩處呼叫端必須真的呼叫同一個共用函式，不能各自長出一份內嵌的 img.onload 壓縮流程
        uploadUsesShared: /compressImageFile\s*\(/.test(uploadFnStr),
        batchUsesShared: /compressImageFile\s*\(/.test(batchFnStr),
        // 偵測到疑似黑圖時應退回原始檔案（return file），不應變成 reject/throw——
        // 這裡刻意跟 student.html 的設計不同，見上方測試說明
        fallsBackToOriginalFile: /return\s+file/.test(afterBlank) && !/throw/.test(afterBlank),
      };
    });
    if (result.skip) return;
    if (!result.usesCreateImageBitmap) throw new Error('compressImageFile() 未使用 createImageBitmap()（優先解碼路徑）');
    if (!result.callsBlankCheck) throw new Error('compressImageFile() 未呼叫 isLikelyBlankCanvas()（黑圖偵測保險網）');
    if (!result.uploadUsesShared) throw new Error('handleStudentPhotoSelect() 未呼叫共用函式 compressImageFile()，可能被還原成各自內嵌的舊壓縮邏輯');
    if (!result.batchUsesShared) throw new Error('batchImportPhotos() 未呼叫共用函式 compressImageFile()，可能被還原成各自內嵌的舊壓縮邏輯');
    if (!result.fallsBackToOriginalFile) throw new Error('compressImageFile() 偵測到疑似黑圖時應退回原始檔案（return file）而非 reject，設計被意外改動');
  });

  await test('T-SEC-55 isLikelyBlankCanvas() 實際偵測全黑／正常顏色 canvas 結果正確（2026-08-21）', async () => {
    // 2026-08-21 新增。不是字串比對，是真的在瀏覽器建立 <canvas> 並實際呼叫函式驗證回傳
    // 值，直接驗證這次修復的核心防線（黑圖偵測閾值）本身可靠，不只是「函式有寫」，比照
    // 姊妹檔 student_test.js 的 S-SEC-48（這裡是 teacher.html 獨立一份的同邏輯函式）。
    const result = await page.evaluate(() => {
      if (typeof isLikelyBlankCanvas !== 'function') return { skip: true };

      function makeCanvasCtx(fillStyle) {
        const canvas = document.createElement('canvas');
        canvas.width = 50;
        canvas.height = 50;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = fillStyle;
        ctx.fillRect(0, 0, 50, 50);
        return ctx;
      }

      // 情境一：從未被畫過、維持預設全透明（RGBA全0）——這正是 drawImage() 靜默失敗時
      // canvas 的真實狀態，不是額外模擬出來的極端案例。
      const blankCanvas = document.createElement('canvas');
      blankCanvas.width = 50; blankCanvas.height = 50;
      const blankCtx = blankCanvas.getContext('2d');

      // 情境二：明確填滿純黑（不透明）——內容本身仍是全黑，理應同樣被判定為疑似失敗。
      const blackCtx = makeCanvasCtx('rgb(0,0,0)');

      // 情境三：正常顏色照片，不應誤判為失敗。
      const redCtx = makeCanvasCtx('rgb(200,80,40)');

      // 情境四：邊界案例——超過閾值(4)的深灰色，不應被誤判（避免閾值被改鬆或改嚴都測不出來）。
      const nearBlackCtx = makeCanvasCtx('rgb(6,6,6)');

      return {
        skip: false,
        blankDetected: isLikelyBlankCanvas(blankCtx, 50, 50),
        solidBlackDetected: isLikelyBlankCanvas(blackCtx, 50, 50),
        normalColorNotFlagged: !isLikelyBlankCanvas(redCtx, 50, 50),
        nearBlackNotFlagged: !isLikelyBlankCanvas(nearBlackCtx, 50, 50),
      };
    });
    if (result.skip) return;
    if (!result.blankDetected)
      throw new Error('isLikelyBlankCanvas() 沒有偵測到「從未繪製、預設全透明」的 canvas（drawImage 靜默失敗的真實狀態）');
    if (!result.solidBlackDetected)
      throw new Error('isLikelyBlankCanvas() 沒有偵測到明確填滿純黑的 canvas');
    if (!result.normalColorNotFlagged)
      throw new Error('isLikelyBlankCanvas() 誤判正常顏色照片為黑圖失敗');
    if (!result.nearBlackNotFlagged)
      throw new Error('isLikelyBlankCanvas() 誤判超過閾值的深灰色照片為黑圖失敗（閾值判斷可能被改鬆或改嚴）');
  });

  await test('T-SEC-56 resolveImgSrc() 只允許本專案 Cloudinary 網域，其餘外部網址一律視為無效來源', async () => {
    // 2026-08-26 新增。背景見本檔案 v33 header。entries[].photos／salaryPhotos 是學生
    // 自己月記文件的一部分，rule.txt 只驗證陣列長度／型別，沒有逐元素驗證網址格式，
    // 技術使用者可繞過正常上傳流程直接呼叫 Firestore API 塞入任意外部網址，之後會被
    // 老師端當成 <img src> 或被 imageToDataUrl() 的 fetch() 真的抓下來，讓「日後打開
    // 這份月記的老師」瀏覽器對外發出請求，是會波及第三人的問題。這裡直接呼叫函式本體
    // 帶各種輸入驗證行為，不是字串比對——比照專案一貫的「Actual execution over
    // reasoning」標準（同 T-SEC-55），寫法比照姊妹檔 student_test.js 的 S-SEC-50（這裡
    // 是 teacher.html 獨立一份的同邏輯函式）。
    const result = await page.evaluate(() => {
      if (typeof resolveImgSrc !== 'function') return { skip: true };
      const cloudPrefix = (typeof CLOUDINARY_CLOUD_NAME === 'string' && CLOUDINARY_CLOUD_NAME)
        ? `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/` : null;
      if (!cloudPrefix) return { skip: true };

      const validCloudUrl = cloudPrefix + 'image/upload/v1/tcivs/test.jpg';
      const maliciousUrl = 'https://evil-tracker.example.com/pixel.png';
      // 只鎖網域字面是不夠的——必須鎖到本專案的 cloud name，否則任何人自己的 Cloudinary
      // 帳號網址一樣會被放行，一樣能達成同樣的追蹤/外洩效果。
      const otherCloudinaryAccount = 'https://res.cloudinary.com/someone-elses-account/image/upload/x.jpg';
      const dataUri = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
      const legacyRawBase64 = '/9j/4AAQSkZJRgABAQEA';

      return {
        skip: false,
        allowsOwnCloudinary: resolveImgSrc(validCloudUrl) === validCloudUrl,
        blocksExternalUrl: resolveImgSrc(maliciousUrl) === '',
        blocksOtherCloudinaryAccount: resolveImgSrc(otherCloudinaryAccount) === '',
        passesThroughDataUri: resolveImgSrc(dataUri) === dataUri,
        prefixesLegacyRawBase64: resolveImgSrc(legacyRawBase64) === ('data:image/jpeg;base64,' + legacyRawBase64),
        handlesEmpty: resolveImgSrc('') === '' && resolveImgSrc(null) === '' && resolveImgSrc(undefined) === '',
      };
    });
    if (result.skip) return;
    if (!result.allowsOwnCloudinary) throw new Error('resolveImgSrc() 誤擋了本專案自己 Cloudinary 帳號的正常網址，可能白名單字串拼錯或 CLOUDINARY_CLOUD_NAME 讀取失敗');
    if (!result.blocksExternalUrl) throw new Error('resolveImgSrc() 沒有擋下非白名單的外部網址，可能被改回 startsWith(\'http\') 就放行的舊寫法——任何日後打開月記/匯出PDF的老師會對外發出請求');
    if (!result.blocksOtherCloudinaryAccount) throw new Error('resolveImgSrc() 只檢查了 res.cloudinary.com 這個網域本身，沒有進一步限定到本專案的 cloud name，其他任何人的 Cloudinary 帳號網址仍會被放行');
    if (!result.passesThroughDataUri) throw new Error('resolveImgSrc() 不再正確處理既有的 data: URI（薪資單/一般照片目前的正常存檔格式），會造成既有照片全部無法顯示');
    if (!result.prefixesLegacyRawBase64) throw new Error('resolveImgSrc() 不再正確處理沒有前綴的舊格式純 base64 字串');
    if (!result.handlesEmpty) throw new Error('resolveImgSrc() 對空值/null/undefined 的處理被改壞');
  });

  await test('T-SEC-57 loadStudentsTable() 真實渲染含撇號姓名/網址的合成名冊資料，實際點擊大頭照確認 openPhotoModal() 收到正確參數', async () => {
    // 2026-08-26 新增，同日修正：初版只做靜態字面比對（讀 loadStudentsTable.toString()
    // 找 openPhotoModal(${jsArg( 字樣），跟 AI_測試架構說明_狀態.md 陷阱19 提醒過的
    // regex/字串搜尋風險是同一類、也抓不到「jsArg() 本身被改壞、但呼叫端字面還在」這種
    // 情境，經協作者複查指出後改寫成真執行版本。loadStudentsTable() 本身依賴
    // getRosterForSelectedTerm()／initStudentTermControls()／updateStudentTermStatus()
    // 三個 Firestore 依賴的函式，測試環境沒有真實連線；改用「在資料邊界注入合成資料」
    // 的 mock 模式——只暫時覆寫這三個外圍函式（不是覆寫要驗證的 loadStudentsTable()
    // 本身，也不是覆寫 jsArg()／escapeHtml()／openPhotoModal()），讓 loadStudentsTable()
    // 內部真正的 roster.map() 渲染邏輯用合成資料完整跑一次、真的寫入
    // #students-table-body 的 DOM，再對真正渲染出來的 <img> 元素觸發真實 click 事件——
    // 這會觸發瀏覽器解析並執行 onclick 屬性字串，不是模擬。合成資料刻意放兩筆：一筆
    // 正常姓名/網址（基準情境），一筆姓名與網址皆含單引號（原始 bug 的觸發條件）。
    // openPhotoModal() 暫時覆寫成記錄呼叫參數而非真的開燈箱，用來斷言「onclick 是否
    // 真的把正確、完整、未被截斷的姓名/網址傳進來」——這件事字面比對測不出來，因為
    // jsArg() 若未來被改壞、但呼叫端寫法字面上仍是 jsArg(...)，字面比對仍會判定通過，
    // 只有真執行才抓得到。修復前的舊程式碼（手動單引號拼接）在這個測試下的實際失敗
    // 現象：第一筆（無特殊字元）正常呼叫，第二筆（含單引號）onclick 屬性字串在瀏覽器
    // 解析執行時會拋出 Uncaught SyntaxError（missing ) after argument list），
    // openPhotoModal() 完全不會被呼叫到——這是實際重現過的失敗模式，不是推論。
    // finally 一律還原三個覆寫函式與 tbody 原始內容，避免汙染後續測試。
    const result = await page.evaluate(async () => {
      if (typeof loadStudentsTable !== 'function' || typeof openPhotoModal !== 'function') return { skip: true };
      const tbody = document.getElementById('students-table-body');
      if (!tbody) return { skip: true };

      const origInit = window.initStudentTermControls;
      const origRoster = window.getRosterForSelectedTerm;
      const origStatus = window.updateStudentTermStatus;
      const origOpenPhotoModal = window.openPhotoModal;
      const savedTbodyHtml = tbody.innerHTML;

      const captured = [];
      const jsErrors = [];
      const onWindowError = e => jsErrors.push(e.message);
      window.addEventListener('error', onWindowError);

      try {
        window.initStudentTermControls = async () => {};
        window.updateStudentTermStatus = async () => {};
        window.getRosterForSelectedTerm = async () => ([
          { seatNo: '05', name: '陳小明', company: 'A公司', email: '', photoUrl: 'https://res.cloudinary.com/dthv3z2q8/image/upload/v1/tcivs/normal.jpg' },
          { seatNo: '09', name: "O'Brien", company: 'B公司', email: '', photoUrl: "https://res.cloudinary.com/dthv3z2q8/image/upload/v1/tcivs/o's.jpg" },
        ]);
        window.openPhotoModal = (src, name) => { captured.push({ src, name }); };

        await loadStudentsTable();

        const imgs = Array.from(tbody.querySelectorAll('.student-photo-cell img'));
        imgs.forEach(img => img.click());

        return {
          skip: false,
          rowCount: tbody.querySelectorAll('tr').length,
          imgCount: imgs.length,
          captured,
          jsErrors,
        };
      } finally {
        window.initStudentTermControls = origInit;
        window.getRosterForSelectedTerm = origRoster;
        window.updateStudentTermStatus = origStatus;
        window.openPhotoModal = origOpenPhotoModal;
        window.removeEventListener('error', onWindowError);
        tbody.innerHTML = savedTbodyHtml;
      }
    });
    if (result.skip) return;
    if (result.imgCount !== 2) throw new Error(`預期渲染出 2 張大頭照 <img>（合成名冊 2 筆皆有 photoUrl），實際找到 ${result.imgCount} 張，DOM 結構可能已改變`);
    if (result.rowCount !== 2) throw new Error(`預期渲染出 2 列 <tr>，實際找到 ${result.rowCount} 列`);
    if (result.captured.length !== 2)
      throw new Error(`點擊 2 張大頭照後，openPhotoModal() 應該被呼叫 2 次，實際只被呼叫 ${result.captured.length} 次——這正是修復前的實際失敗模式：姓名/網址含單引號那一列的 onclick 在瀏覽器解析執行時拋出例外（實測訊息：${JSON.stringify(result.jsErrors)}），該次點擊完全不會呼叫到 openPhotoModal()`);
    const normal = result.captured[0];
    const apostrophe = result.captured[1];
    if (!normal || normal.name !== '陳小明' || normal.src !== 'https://res.cloudinary.com/dthv3z2q8/image/upload/v1/tcivs/normal.jpg')
      throw new Error(`第一筆（無特殊字元）合成資料點擊後 openPhotoModal() 收到的參數不正確：${JSON.stringify(normal)}`);
    if (!apostrophe || apostrophe.name !== "O'Brien" || apostrophe.src !== "https://res.cloudinary.com/dthv3z2q8/image/upload/v1/tcivs/o's.jpg")
      throw new Error(`第二筆（姓名/網址含單引號）點擊後 openPhotoModal() 收到的參數不正確或被截斷：${JSON.stringify(apostrophe)}——單引號可能在傳遞過程中破壞了 JS 字串邊界`);
  });

  await test('T-SEC-58 系統設定頁三個外部主控台連結（Cloudinary／Firestore）皆有 rel="noopener"', async () => {
    // 2026-08-26 新增。這三個 target="_blank" 連結（Cloudinary 資料夾刪除／Firestore
    // 用量／Cloudinary 用量報表）原本缺少 rel="noopener"，開啟的分頁能透過 window.opener
    // 存取回原分頁（reverse tabnabbing）。網址本身是寫死的 Cloudinary/Firebase 主控台
    // 連結、非使用者資料，可利用性趨近零，但修法零成本，順手補上。這幾個連結是
    // #page-t-settings 靜態 HTML 的一部分（不是 JS 動態產生），不需要老師 session 或
    // 導覽到該頁，頁面載入時就存在於 DOM。
    const result = await page.evaluate(() => {
      const consoleHosts = ['console.cloudinary.com', 'console.firebase.google.com'];
      const links = Array.from(document.querySelectorAll('a[target="_blank"]'))
        .filter(a => consoleHosts.some(h => (a.getAttribute('href') || '').includes(h)));
      return {
        found: links.length,
        missing: links
          .filter(a => !(a.getAttribute('rel') || '').split(/\s+/).includes('noopener'))
          .map(a => a.getAttribute('href')),
      };
    });
    if (result.found < 3) throw new Error(`預期至少找到 3 個指向 Cloudinary/Firebase 主控台的 target="_blank" 連結，實際找到 ${result.found} 個——連結可能被搬移、刪除或改了網址，需要重新確認`);
    if (result.missing.length > 0) throw new Error(`以下連結缺少 rel="noopener"：${result.missing.join('；')}`);
  });

  await test('T-SEC-59 renderSalaryStatsFromCache() 改用「學期＋座號」複合 key，跨學期同座號的兩位不同學生不再被誤合併；真的撞號時座號欄位正確加註學期，無撞號時維持裸座號', async () => {
    // 背景：座號每學期重新分配，「統計總覽→薪資統計」畫面預設不選日期（起訖日期兩個
    // 欄位皆留空）時，撈的是整個 collectionGroup 查詢、橫跨所有學期的月記。
    // renderSalaryStatsFromCache() 原本用裸座號當 studentMap／companyMap 的 key，若
    // 同一座號在不同學期被分給不同學生，會把兩人的薪資紀錄誤合併成一筆（平均薪資／
    // 月數被錯誤加總，其中一人從表格上完全消失）。這裡直接呼叫真正部署的
    // renderSalaryStatsFromCache()（不是重寫一份簡化版邏輯驗證），暫時覆寫它下游會
    // 呼叫的 5 個渲染函式為 no-op（隔離掉這次不需要驗證的下游 DOM 需求，做法比照
    // T-SEC-57 暫時覆寫 loadStudentsTable() 依賴的 Firestore 函式），呼叫結束後即時
    // 還原。座號01橫跨114-2（學生甲）／115-1（學生乙）兩個學期、同屬A公司（真正撞號
    // 情境）；座號02只在115-1（學生丙）、屬B公司，當作「無撞號」對照組，確認修復後
    // 沒有撞號的座號完全不受影響、不會被誤加上學期標註。
    // 2026-08-29 修正（首次實測發現）：renderSalaryStatsFromCache() 內部會自己呼叫
    // getSelectedCompanies()（第5328行），這個函式讀的是真正頁面上目前存在的
    // .company-cb 核取方塊——測試帳號在這之前的頁面操作已經讓畫面載入過真實公司資料，
    // 這些核取方塊代表的是「真正報名的公司名稱」，不包含這裡合成的「A公司」／「B公司」。
    // 若不一併覆寫，isCompanySelected() 會把兩筆合成月記全部濾掉（因為合成公司名不在
    // 真實核取方塊清單裡），studentMap 變空、「有薪資記錄學生」顯示 0 人，而不是真的
    // 因為複合 key 合併邏輯壞掉。renderWorkTypeStats() 不受這個問題影響，因為它把
    // selectedCompanies 當一般參數直接傳入（呼叫端直接傳 null），不像
    // renderSalaryStatsFromCache() 完全沒有從外部注入這個依賴的管道，只能覆寫全域函式
    // 本身。覆寫成固定回傳 null（等同「畫面上沒有勾選任何公司篩選」的預設狀態），呼叫
    // 結束後立即還原，避免影響同一個瀏覽器分頁後續其他測試。
    const result = await page.evaluate(() => {
      if (typeof renderSalaryStatsFromCache !== 'function') return { skip: true };
      const origFocus = window.renderSalaryFocus;
      const origAlerts = window.renderSalaryAlerts;
      const origLine = window.renderSalaryLineChart;
      const origBar = window.renderSalaryBarChart;
      const origSwitch = window.switchSalaryDetailTab;
      const origGetSelectedCompanies = window.getSelectedCompanies;
      try {
        window.renderSalaryFocus = () => {};
        window.renderSalaryAlerts = () => {};
        window.renderSalaryLineChart = () => {};
        window.renderSalaryBarChart = () => {};
        window.switchSalaryDetailTab = () => {};
        window.getSelectedCompanies = () => null;

        const journals = [
          { seatNo: '01', semester: '114-2', studentName: '學生甲', company: 'A公司', salary: 30000 },
          { seatNo: '01', semester: '114-2', studentName: '學生甲', company: 'A公司', salary: 32000 },
          { seatNo: '01', semester: '115-1', studentName: '學生乙', company: 'A公司', salary: 50000 },
          { seatNo: '02', semester: '115-1', studentName: '學生丙', company: 'B公司', salary: 40000 },
        ];
        const cache = { allActiveJournals: journals, salaryJournals: journals, stuCompanyMap: {}, stuInfoMap: {} };
        renderSalaryStatsFromCache(cache);

        return {
          skip: false,
          studentCount: document.getElementById('salary-student-count').textContent,
          studentTableHtml: document.getElementById('salary-student-table').innerHTML,
          companyTableHtml: document.getElementById('salary-company-table').innerHTML,
        };
      } finally {
        window.renderSalaryFocus = origFocus;
        window.renderSalaryAlerts = origAlerts;
        window.renderSalaryLineChart = origLine;
        window.renderSalaryBarChart = origBar;
        window.switchSalaryDetailTab = origSwitch;
        window.getSelectedCompanies = origGetSelectedCompanies;
      }
    });
    if (result.skip) return;
    if (String(result.studentCount) !== '3')
      throw new Error(`「有薪資記錄學生」應顯示 3 人（學生甲/乙/丙各自獨立），實際顯示 ${result.studentCount}——跨學期同座號的兩位學生可能又被誤合併成一人`);
    if (!result.studentTableHtml.includes('學生甲') || !result.studentTableHtml.includes('學生乙') || !result.studentTableHtml.includes('學生丙'))
      throw new Error(`表格內容應同時包含學生甲／學生乙／學生丙三個姓名，實際：${result.studentTableHtml}——其中一位可能因為跟另一位共用座號而在合併時消失`);
    if (!result.studentTableHtml.includes('01（114-2）') || !result.studentTableHtml.includes('01（115-1）'))
      throw new Error(`座號01在兩個學期真的撞號，兩列都應該加註學期（格式「01（學期）」），實際：${result.studentTableHtml}`);
    if (!/>02</.test(result.studentTableHtml) || result.studentTableHtml.includes('02（'))
      throw new Error(`座號02沒有跨學期撞號，應維持裸座號「02」、不應被加註學期，實際：${result.studentTableHtml}——可能誤觸發了所有座號都加註學期`);
    if (!/<td>A公司<\/td><td>2<\/td>/.test(result.companyTableHtml))
      throw new Error(`「各公司薪資」A公司學生數應為 2（學生甲＋學生乙，複合key去重），實際：${result.companyTableHtml}`);
    if (!/<td>B公司<\/td><td>1<\/td>/.test(result.companyTableHtml))
      throw new Error(`「各公司薪資」B公司學生數應為 1（對照組，不受本次修復影響），實際：${result.companyTableHtml}`);
  });

  await test('T-SEC-60 renderWorkTypeStats() 的學生去重改用「學期＋座號」複合 key，展開的學生名單撞號時正確加註學期', async () => {
    // 同上一條的背景，這裡是另一個獨立的資料結構（typeMap[type].students/studentList）,
    // 原本也是用裸座號 Set 判斷「這個人算過了沒」，會讓跨學期撞號的第二位學生從「X人」
    // 計數與展開名單裡完全消失。這裡座號01橫跨114-2（學生甲）／115-1（學生乙）兩個學期、
    // 都做「生產製造」；座號02只在115-1（學生丙）、做「品管」，當無撞號對照組。
    const result = await page.evaluate(() => {
      if (typeof renderWorkTypeStats !== 'function') return { skip: true };
      const journals = [
        { seatNo: '01', semester: '114-2', studentName: '學生甲', company: 'A公司', entries: [{ type: '生產製造' }] },
        { seatNo: '01', semester: '115-1', studentName: '學生乙', company: 'B公司', entries: [{ type: '生產製造' }] },
        { seatNo: '02', semester: '115-1', studentName: '學生丙', company: 'A公司', entries: [{ type: '品管' }] },
      ];
      renderWorkTypeStats(journals, null);
      const typeMap = window._worktypeMap || {};
      const production = typeMap['生產製造'];
      const qc = typeMap['品管'];
      if (!production || !qc) return { skip: true };
      return {
        skip: false,
        productionSize: production.students.size,
        productionList: production.studentList,
        qcList: qc.studentList,
      };
    });
    if (result.skip) return;
    if (result.productionSize !== 2)
      throw new Error(`「生產製造」students.size 應為 2（學生甲/乙各自獨立），實際 ${result.productionSize}——跨學期撞號可能又把兩人合併成一人`);
    const seatDisplays = (result.productionList || []).map(s => s.seatDisplay).sort();
    if (JSON.stringify(seatDisplays) !== JSON.stringify(['01（114-2）', '01（115-1）']))
      throw new Error(`「生產製造」展開名單兩筆座號01都應加註學期，實際 seatDisplay：${JSON.stringify(seatDisplays)}`);
    const qcEntry = (result.qcList || [])[0];
    if (!qcEntry || qcEntry.seatDisplay !== '02')
      throw new Error(`「品管」座號02沒有跨學期撞號，seatDisplay 應維持裸座號「02」，實際：${JSON.stringify(result.qcList)}`);
  });

  await test('T-SEC-61 computeCollidingSeatNos()／seatDisplayWithSemester() 共用函式：正確偵測撞號、格式正確、無撞號時原樣回傳', async () => {
    const result = await page.evaluate(() => {
      if (typeof computeCollidingSeatNos !== 'function' || typeof seatDisplayWithSemester !== 'function') return { skip: true };
      const colliding = computeCollidingSeatNos([
        { seatNo: '01', semester: '114-2' },
        { seatNo: '01', semester: '115-1' },
        { seatNo: '02', semester: '115-1' },
      ]);
      return {
        skip: false,
        has01: colliding.has('01'),
        has02: colliding.has('02'),
        collidingFormatted: seatDisplayWithSemester('01', '114-2', colliding),
        nonCollidingFormatted: seatDisplayWithSemester('02', '115-1', colliding),
      };
    });
    if (result.skip) return;
    if (!result.has01) throw new Error('座號01對應到兩個不同學期，computeCollidingSeatNos() 應判定為撞號');
    if (result.has02) throw new Error('座號02只對應到一個學期，computeCollidingSeatNos() 不應判定為撞號');
    if (result.collidingFormatted !== '01（114-2）')
      throw new Error(`撞號座號應格式化為「01（114-2）」，實際：${result.collidingFormatted}`);
    if (result.nonCollidingFormatted !== '02')
      throw new Error(`無撞號座號應原樣回傳裸座號「02」，實際：${result.nonCollidingFormatted}——加註學期的邏輯可能誤套用到所有座號`);
  });

  await test('T-SEC-62 exportAllStatsExcel() 的 stuSalaryRows／companyAggMap 改用「學期＋座號」複合 key（靜態原始碼比對）', async () => {
    // exportAllStatsExcel() 內部直接呼叫真正的 Firestore collectionGroup/getDocs，
    // 無法像 T-SEC-59/60 那樣單純注入合成資料執行，改用 codeOnly() 過濾註解後對原始碼
    // 字串做靜態比對（比照 T-SEC-53 對 saveAllDeadlines() 的既有做法）。這個函式內部
    // 有大段中文說明性註解夾在程式碼中間，比對前務必先過濾掉整行都是註解的行，避免像
    // S-SEC-08／T-SEC-30／T-SEC-34 那樣命中註解文字本身而誤判。
    const result = await page.evaluate(() => {
      if (typeof exportAllStatsExcel !== 'function') return { skip: true };
      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const fnStr = codeOnly(exportAllStatsExcel.toString());
      return {
        skip: false,
        stuSalaryComparesSemester: /j\.seatNo\s*===\s*s\.id\s*&&\s*j\.semester\s*===\s*s\.semester/.test(fnStr),
        stuSalaryUsesSeatDisplay: /seatDisplayWithSemester\s*\(\s*s\.seatNo\s*\|\|\s*s\.id/.test(fnStr),
        companyAggUsesCompositeKey: /companyAggMap\[c\]\.studentSet\.add\s*\(\s*`\$\{j\.semester\}-\$\{j\.seatNo\}`\s*\)/.test(fnStr),
      };
    });
    if (result.skip) return;
    if (!result.stuSalaryComparesSemester)
      throw new Error('exportAllStatsExcel() 的 stuSalaryRows 篩選條件（濾掉註解行後）找不到 j.semester === s.semester 比對，可能又跟裸座號比對脫鉤，Excel 匯出會把跨學期同座號的不同學生薪資紀錄合併成一列');
    if (!result.stuSalaryUsesSeatDisplay)
      throw new Error('exportAllStatsExcel() 的 stuSalaryRows 座號欄位（濾掉註解行後）找不到 seatDisplayWithSemester() 呼叫，撞號時可能不會加註學期');
    if (!result.companyAggUsesCompositeKey)
      throw new Error('exportAllStatsExcel() 的 companyAggMap.studentSet.add()（濾掉註解行後）沒有使用「學期＋座號」複合 key，Excel「各公司薪資」工作表的學生數欄位可能又低估跨學期同座號的學生數');
  });

  await test('T-SEC-63 loadWorkTypeStats() 公司欄位 fallback 改為「未填寫」而非空字串，公司未填的學生工作類型紀錄不再被篩選清單靜默排除', async () => {
    // 背景：loadWorkTypeStats() 原本 company: j.company || studentMap[...]?.company || ''
    // （fallback 到空字串），跟同一份檔案的 loadLocationStats()（company: data.company ||
    // s.company || '未填寫'）與 loadSalaryStats()（透過 getJournalCompany()／
    // normalizeCompanyName() 同樣 fallback 到 '未填寫'）不一致。連鎖效應：
    // ①populateCompanyFilter() 呼叫前的 `journals.map(j => j.company).filter(Boolean)`
    // 會把空字串濾掉，公司篩選清單永遠不會出現「未填寫」這個選項；②renderWorkTypeStats()
    // 的 isCompanySelected() 內部雖然會把空字串正規化成 '未填寫' 去查 selectedCompanies
    // 這個 Set，但 Set 裡從未有過這個 key，比對必然失敗，該筆月記連同底下所有 entries 被
    // 整個跳過（不是顯示成「未填寫」分類，是完全從統計消失）。
    // loadWorkTypeStats() 本身因為內部直接呼叫真正的 Firestore collectionGroup/getDocs，
    // 無法單純注入合成資料（同 T-SEC-62 對 exportAllStatsExcel() 的既有處理方式），這裡
    // 分兩部分驗證：①靜態比對函式本體（濾掉註解行，避免命中函式內解釋性註解裡也會出現的
    // '未填寫' 字樣，同陷阱19／T-SEC-62 既有做法）確認 fallback 字面值確實是 '未填寫'、
    // 不是舊版的 ''；②真的呼叫 populateCompanyFilter()／getSelectedCompanies()／
    // renderWorkTypeStats() 三個真正部署的函式（不是重寫簡化版邏輯判斷），用「company
    // 已套用 loadWorkTypeStats() fallback 後」的合成月記重現公司篩選清單建立→畫面勾選→
    // 讀回選取狀態→套用篩選→統計這條完整鏈路，確認 company='未填寫' 的月記不會被靜默
    // 排除在工作類型統計之外。
    const result = await page.evaluate(() => {
      if (typeof renderWorkTypeStats !== 'function'
        || typeof populateCompanyFilter !== 'function'
        || typeof getSelectedCompanies !== 'function'
        || typeof loadWorkTypeStats !== 'function') return { skip: true };

      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const fnStr = codeOnly(loadWorkTypeStats.toString());
      const hasFilledFallback = /\?\.company\s*\|\|\s*'未填寫'/.test(fnStr);
      const hasOldEmptyFallback = /\?\.company\s*\|\|\s*''/.test(fnStr);

      const cbList = document.getElementById('company-checkbox-list');
      if (!cbList) return { skip: true };
      const origHtml = cbList.innerHTML;
      let typeMap = {};
      try {
        // 強制視為「第一次建立清單」（hadOldOptions=false），讓新公司名單全部預設
        // checked，不受先前測試/操作殘留的勾選狀態影響，確保測試結果可重現。
        cbList.innerHTML = '';
        const journals = [
          { seatNo: '01', semester: '115-1', studentName: '學生甲', company: '未填寫', entries: [{ type: '生產製造' }] },
          { seatNo: '02', semester: '115-1', studentName: '學生乙', company: 'A公司', entries: [{ type: '品管' }] },
        ];
        // 重現 loadWorkTypeStats() 同一段公司清單建立邏輯（journals.map(j => j.company).filter(Boolean)）
        const companies = journals.map(j => j.company).filter(Boolean);
        populateCompanyFilter(companies);
        const selectedCompanies = getSelectedCompanies();
        renderWorkTypeStats(journals, selectedCompanies);
        typeMap = window._worktypeMap || {};
      } finally {
        cbList.innerHTML = origHtml;
      }
      return {
        skip: false,
        hasFilledFallback,
        hasOldEmptyFallback,
        productionCount: typeMap['生產製造']?.count ?? null,
        qcCount: typeMap['品管']?.count ?? null,
      };
    });
    if (result.skip) return;
    if (!result.hasFilledFallback)
      throw new Error("loadWorkTypeStats() 的 company fallback（濾掉註解行後）找不到 fallback 到字面值 '未填寫' 的寫法，可能又改回其他值，跟 loadLocationStats() 不一致");
    if (result.hasOldEmptyFallback)
      throw new Error("loadWorkTypeStats() 的 company fallback（濾掉註解行後）仍比對到舊版 fallback 到空字串 '' 的寫法，修復可能被還原");
    if (result.productionCount !== 1)
      throw new Error(`公司欄位為「未填寫」的月記，其工作類型紀錄應正常被統計（「生產製造」應有1筆），實際 ${result.productionCount}——可能又被公司篩選清單靜默排除`);
    if (result.qcCount !== 1)
      throw new Error(`對照組（公司='A公司'）的「品管」應正常統計為1筆，實際 ${result.qcCount}`);
  });

  await test('T-SEC-64 confirmTeacherBatchDelete() 學生清單摘要改用「學期＋座號」複合 key 去重，跨學期批次刪除時不再把座號重複的不同學生蓋掉', async () => {
    // 背景：confirmTeacherBatchDelete()（批次刪除確認視窗）的「受影響學生清單」原本用
    // 裸座號 j.seatNo 當 key 去重。「月記總覽」未套用日期篩選時天生橫跨所有學期（跟
    // renderSalaryStatsFromCache() 等處同一種情境），若批次刪除的勾選範圍剛好包含兩個
    // 不同學期、座號重複的學生，裸座號會把後面那位的姓名蓋掉、Object.keys(studentSet).length
    // 算出的人數也少算一人，讓確認視窗顯示的「👥 學生：」清單與人數不準確。只影響刪除前的
    // 確認文字，不影響實際刪除範圍——executeTeacherBatchDelete() 本來就逐筆用
    // ownerUid+seatNo+semester+month 精確定位，不經過這裡的 studentSet，這裡不重複驗證。
    // 這裡直接呼叫真正部署的 confirmTeacherBatchDelete()（不重寫簡化版邏輯），暫時在
    // #t-journals-list 注入兩個座號同為01、分屬不同學期（114-2／115-1，月份都在各自
    // 學期合法範圍內）的合成 checkbox（比照 t-journal-select-cb 既有 data-* 屬性格式），
    // 驗證確認視窗內容同時列出兩位學生，不會被誤合併成一人；測試結束後移除注入的
    // checkbox、還原按鈕 onclick、關閉彈出的 modal，避免影響後續測試。
    const result = await page.evaluate(() => {
      if (typeof confirmTeacherBatchDelete !== 'function') return { skip: true };
      const list = document.getElementById('t-journals-list');
      const infoEl = document.getElementById('t-batch-delete-info');
      const btn = document.getElementById('t-batch-delete-confirm-btn');
      if (!list || !infoEl || !btn) return { skip: true };
      // 防禦性處理：這條測試的斷言（尤其「共 2 筆」）原本隱含假設「執行到這裡時
      // #t-journals-list 裡沒有其他已勾選的 checkbox」。目前全檔只有這一處會操作
      // .t-journal-select-cb，理論上安全，但這是共用 DOM，未來若有其他測試也去勾選
      // 這個列表、忘記還原，會讓這條測試的計數失準。改成不依賴這個外部假設：先記錄
      // 並暫時取消任何既有已勾選項，結束後逐一還原成執行前的狀態，讓斷言只反映這次
      // 注入的兩筆合成資料。
      const preExistingChecked = [...list.querySelectorAll('.t-journal-select-cb:checked')];
      preExistingChecked.forEach(cb => { cb.checked = false; });
      const injected = document.createElement('div');
      injected.id = '__test_t_sec_64_cbs__';
      injected.innerHTML = `
        <input type="checkbox" class="t-journal-select-cb" checked data-seat="01" data-sem="114-2" data-month="3" data-uid="__test_uid_a__" data-name="學生甲">
        <input type="checkbox" class="t-journal-select-cb" checked data-seat="01" data-sem="115-1" data-month="9" data-uid="__test_uid_b__" data-name="學生乙">
      `;
      list.appendChild(injected);
      const origBtnOnclick = btn.onclick;
      const origInfoHtml = infoEl.innerHTML;
      try {
        confirmTeacherBatchDelete();
        return { skip: false, infoHtml: infoEl.innerHTML };
      } finally {
        injected.remove();
        preExistingChecked.forEach(cb => { cb.checked = true; }); // 還原成執行前的勾選狀態
        btn.onclick = origBtnOnclick; // 避免殘留指向這次合成資料（假 ownerUid）的刪除 handler
        infoEl.innerHTML = origInfoHtml;
        if (typeof closeModal === 'function') closeModal('t-batch-delete-modal');
      }
    });
    if (result.skip) return;
    if (!result.infoHtml.includes('學生甲') || !result.infoHtml.includes('學生乙'))
      throw new Error(`兩個不同學期、座號同為01的學生應同時列在確認視窗裡，實際：${result.infoHtml}——可能又被裸座號去重蓋掉其中一位`);
    if (!result.infoHtml.includes('2 筆'))
      throw new Error(`確認視窗應顯示共 2 筆月記，實際：${result.infoHtml}`);
  });

  await test('T-19 無嚴重 JS 錯誤（ReferenceError / SyntaxError）', async () => {
    const errors = page._testErrors || [];
    const serious = errors.filter(e =>
      e.includes('ReferenceError') || e.includes('SyntaxError')
    );
    if (serious.length > 0) throw new Error(serious[0]);
  });


  // ════════════════════════════════════════
  // T-SEC-65 / T-SEC-66　2026-08-30 新增：登入流程稽核（onAuthStateChanged 重複實作／
  // googleTeacherLogin() popup失敗與驗證失敗混用同一 catch）。與 student_test.js 的
  // S-SEC-53／S-SEC-54 對稱新增，背景見該處註解與 AI_CONTEXT_歷程.md 對應段落。
  // ════════════════════════════════════════

  await test('T-SEC-65 onAuthStateChanged 自動恢復登入改直接呼叫 handleTeacherLoginUser()，不再重複實作一份會靜默處理的驗證邏輯', async () => {
    // 對稱於 student_test.js 的 S-SEC-53。背景：onAuthStateChanged 的 callback 原本
    // 另外重寫一份跟 handleTeacherLoginUser() 幾乎一樣的驗證邏輯（查 /admins/{uid}／
    // emailKey、判斷是否有老師權限等），兩處已經各自演化出落差——「非校內信箱」分支
    // 這裡原本只 signOut() 沒有 toast 說明原因，使用者會被靜默登出；「沒有老師權限」
    // 分支這裡原本只 hideLoading() 也沒有 toast（對照 handleTeacherLoginUser() 會顯示
    // 「❌ 您沒有老師權限，請聯絡系統管理員」）。改為直接呼叫 handleTeacherLoginUser()，
    // 單一事實來源。
    //
    // 跟 S-SEC-53 同一套訊號交叉驗證，這裡額外多一項——④視窗內不應該再獨立宣告
    // `let isAdmin = false`（舊邏輯自己判斷 isAdmin 的特徵變數），因為現在這個判斷完全
    // 交給 handleTeacherLoginUser() 內部處理，onAuthStateChanged 不該再自己算一次。
    const result = await page.evaluate(() => {
      const scripts = Array.from(document.querySelectorAll('script:not([src])'))
        .map(s => s.textContent).join('\n');

      const callIdx = scripts.search(/onAuthStateChanged\s*\(\s*auth\s*,\s*async\s*\(user\)\s*=>\s*\{/);
      if (callIdx === -1) return { skip: true };
      const windowText = scripts.slice(callIdx, callIdx + 3200);
      const codeOnlyWindow = windowText.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');

      const callsSharedFn = /await\s+handleTeacherLoginUser\s*\(\s*user\s*\)/.test(codeOnlyWindow);
      const noDirectSignOut = !/signOut\s*\(/.test(codeOnlyWindow);
      const dupSignature = "getDoc(doc(db, 'admins', user.uid))";
      const dupCount = scripts.split(dupSignature).length - 1;
      const noIndependentIsAdminVar = !/let\s+isAdmin\s*=\s*false/.test(codeOnlyWindow);

      return { skip: false, callsSharedFn, noDirectSignOut, dupCount, noIndependentIsAdminVar };
    });

    if (result.skip) return;
    if (!result.callsSharedFn) throw new Error('onAuthStateChanged 的 callback 找不到直接呼叫 await handleTeacherLoginUser(user)，可能仍是另外重寫的一份邏輯');
    if (!result.noDirectSignOut) throw new Error('onAuthStateChanged 的 callback 內仍直接呼叫 signOut(...)，疑似殘留舊的重複實作（「非校內信箱」分支曾經因此靜默登出、不顯示原因）');
    if (result.dupCount !== 1) throw new Error(`getDoc(doc(db, 'admins', user.uid)) 這個查詢語句在整份程式碼中出現 ${result.dupCount} 次（預期恰好1次，只在 handleTeacherLoginUser() 內部），代表 onAuthStateChanged 可能仍殘留一份重複實作的查詢邏輯，未真正改為委派`);
    if (!result.noIndependentIsAdminVar) throw new Error('onAuthStateChanged 的 callback 內仍自己宣告 isAdmin 變數並判斷權限，疑似殘留舊邏輯（「沒有老師權限」分支曾經因此只 hideLoading() 沒有 toast 說明原因）');
  });

  await test('T-SEC-66 googleTeacherLogin() 的 handleTeacherLoginUser() 驗證失敗跟 signInWithPopup() 本身失敗分開處理', async () => {
    // 對稱於 student_test.js 的 S-SEC-54。teacher.html 原本就有 finally{ hideLoading() }
    // （student.html 原本沒有，已同步補上，見 S-SEC-54），這裡不用再檢查 finally 是否
    // 存在本身這件事，但要確認拆開兩層 try/catch 之後這層 finally 仍然保留（沒有在
    // 重構過程中被誤刪，變成跟 student.html 修好前一樣不對稱）。其餘檢查邏輯與
    // S-SEC-54 相同。
    const result = await page.evaluate(() => {
      const fnStr = (typeof googleTeacherLogin === 'function') ? googleTeacherLogin.toString() : '';
      if (!fnStr) return { skip: true };
      const codeOnly = fnStr.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');

      const callIdx = codeOnly.search(/await\s+handleTeacherLoginUser\s*\(/);
      if (callIdx === -1) return { skip: false, callFound: false };
      const before = codeOnly.slice(0, callIdx);
      const after = codeOnly.slice(callIdx);

      const fallbackBeforeCall = /startTeacherRedirectLogin\s*\(\s*\)/.test(before);
      const noFallbackAfterCall = !/startTeacherRedirectLogin\s*\(\s*\)/.test(after);
      const hasOwnCatchAfterCall = /catch\s*\(\s*e\s*\)/.test(after.slice(0, 400));
      const cancelGuardBeforeCall = /popup-closed-by-user/.test(before) && /cancelled-popup-request/.test(before);

      const hasFinally = /finally\s*\{/.test(fnStr);
      const fIdx = fnStr.search(/finally\s*\{/);
      const finallyHasHideLoading = fIdx !== -1 && /hideLoading\s*\(\s*\)/.test(fnStr.slice(fIdx, fIdx + 400));

      return {
        skip: false, callFound: true,
        fallbackBeforeCall, noFallbackAfterCall, hasOwnCatchAfterCall,
        cancelGuardBeforeCall, hasFinally, finallyHasHideLoading,
      };
    });

    if (result.skip) return;
    if (!result.callFound) throw new Error('googleTeacherLogin() 找不到 await handleTeacherLoginUser(...) 呼叫');
    if (!result.cancelGuardBeforeCall) throw new Error('googleTeacherLogin() 找不到「使用者主動取消不重試」的判斷，或它被移到 handleTeacherLoginUser() 呼叫之後（順序不對）');
    if (!result.fallbackBeforeCall) throw new Error('googleTeacherLogin() 的 startTeacherRedirectLogin() fallback 呼叫消失了，popup 失敗時可能不會再自動改走 redirect');
    if (!result.noFallbackAfterCall) throw new Error('googleTeacherLogin() 呼叫 handleTeacherLoginUser() 之後仍看得到 startTeacherRedirectLogin()，代表 handleTeacherLoginUser() 拋出的例外可能還是會被誤判成 popup 失敗、觸發一次不必要的 redirect');
    if (!result.hasOwnCatchAfterCall) throw new Error('googleTeacherLogin() 呼叫 handleTeacherLoginUser() 之後找不到緊接的 catch(e)，驗證失敗的例外可能沒有獨立處理');
    if (!result.hasFinally || !result.finallyHasHideLoading) throw new Error('googleTeacherLogin() 的 finally{ hideLoading() } 不見了，拆開兩層 try/catch 時可能被誤刪');
  });


  // ════════════════════════════════════════
  // T-SEC-67　2026-08-30 新增：GoogleAuthProvider 的 hd（hosted domain）網域參數
  // ════════════════════════════════════════
  // 對稱於 student_test.js 的 S-SEC-55。背景：跟 T-SEC-65／T-SEC-66 同一輪「兩端登入
  // 流程稽核」當時一併發現、稍後才補上測試的第三項問題，完整背景見本檔案開頭 v37
  // changelog 與 AI_CONTEXT_歷程.md 對應段落。
  // ════════════════════════════════════════

  await test('T-SEC-67 GoogleAuthProvider 加上 hd（hosted domain）參數，Google 帳號選擇畫面優先顯示/導向校內帳號', async () => {
    // 對稱於 student_test.js 的 S-SEC-55。背景：new GoogleAuthProvider() 原本完全
    // 沒有網域限制——使用者按下「用 Google 登入」時，Google 自己跳出來的帳號選擇
    // 畫面會列出裝置上任何已登入過的帳號，不分校內外。最常撞到這條路的不是入侵者，
    // 是裝置上同時登過個人 Gmail 跟學校帳號的合法使用者，選錯很自然。選了非校網域
    // 帳號後，整趟「跳出 Google 頁面→選帳號→授權→跳回網站」都會白走一次，才在終點
    // 被 handleTeacherLoginUser() 的 SCHOOL_DOMAIN 檢查打回票。hd（hosted domain）
    // 是 OAuth 標準參數，提前告訴 Google 自己的畫面「該選哪個網域的帳號」，把「選錯」
    // 盡量攔在起點。
    //
    // 這只是 UX 優化、不是安全邊界——官方文件寫明使用者仍可在 Google 畫面點「使用
    // 其他帳戶」手動輸入非校網域帳號硬是完成登入，hd 擋不住這條路；真正的資料安全
    // 邊界從頭到尾都是 rule.txt 的 schoolUser()，不管 hd 有沒有設，就算真的用非校
    // 網域帳號登入成功，也一筆資料讀不到。hd 的實際效果完全發生在 Google 自己的
    // 伺服器/畫面上，不是這裡的程式碼能驗證的行為——這裡只能靜態確認
    // setCustomParameters() 真的有被呼叫、且帶正確的網域值，防止未來重構時被悄悄拿掉
    // 或打錯字，不是證明 Google 帳號選擇器真的優先顯示了校內帳號（後者需要實機登入
    // 才能驗證，不在自動化測試涵蓋範圍內）。
    //
    // provider 是 <script type="module"> 裡的區塊變數，不會掛在 window 上，跟
    // onAuthStateChanged 的 callback（T-SEC-65）一樣要對整份頁面 inline <script>
    // 原始碼文字定位；module script 沒有 src 屬性，
    // document.querySelectorAll('script:not([src])') 一樣抓得到它的 textContent。
    const result = await page.evaluate(() => {
      const scripts = Array.from(document.querySelectorAll('script:not([src])'))
        .map(s => s.textContent).join('\n');

      const providerIdx = scripts.search(/const\s+provider\s*=\s*new\s+GoogleAuthProvider\s*\(\s*\)\s*;/);
      if (providerIdx === -1) return { skip: true };
      const windowText = scripts.slice(providerIdx, providerIdx + 1000);
      const codeOnlyWindow = windowText.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');

      const callsSetCustomParameters = /provider\.setCustomParameters\s*\(\s*\{[^}]*\}\s*\)/.test(codeOnlyWindow);
      const hdMatch = codeOnlyWindow.match(/hd\s*:\s*'([^']*)'/);

      return { skip: false, callsSetCustomParameters, hdValue: hdMatch ? hdMatch[1] : null };
    });

    if (result.skip) return;
    if (!result.callsSetCustomParameters) throw new Error('provider.setCustomParameters(...) 呼叫消失了，Google 帳號選擇畫面可能不再優先顯示校內帳號');
    if (result.hdValue !== 'tcivs.tc.edu.tw') throw new Error(`hd 參數的網域值不正確，實際為 ${JSON.stringify(result.hdValue)}，預期 'tcivs.tc.edu.tw'（須跟 SCHOOL_DOMAIN 保持同步）`);
  });


  // ════════════════════════════════════════
  // T-SEC-68 / T-SEC-69　2026-08-31 新增：pdfJournalBlock() 薪資顯示bug／
  // executeTeacherBatchDelete() 快取修剪bug（使用者稽核發現）
  // ════════════════════════════════════════
  // 背景見本檔案開頭 v38 changelog。①與 student_test.js 的 S-SEC-57 對稱；
  // ②執行順序假設（slice(0, success)）造成的快取誤標問題。
  // ════════════════════════════════════════

  await test('T-SEC-68 pdfJournalBlock() 薪資「沒填」PDF匯出不再顯示成「0 元」，維持顯示「-」', async () => {
    // 對稱於 student_test.js 的 S-SEC-57。pdfJournalBlock() 回傳 pdfmake 內容陣列
    // （純資料結構，不碰 DOM／Firestore），直接呼叫並在回傳陣列裡找「本月薪資」那一項
    // 文字比對，真執行而非靜態比對。
    const result = await page.evaluate(() => {
      if (typeof pdfJournalBlock !== 'function') return { skip: true };
      const findSalaryLine = (content) => {
        const item = (content || []).find(c => c && typeof c.text === 'string' && c.text.includes('本月薪資'));
        return item ? item.text : null;
      };
      const notFilled = findSalaryLine(pdfJournalBlock({ salary: null, entries: [], _pdfEntries: [] }, 0));
      const filledZero = findSalaryLine(pdfJournalBlock({ salary: 0, entries: [], _pdfEntries: [] }, 0));
      const filledNormal = findSalaryLine(pdfJournalBlock({ salary: 500, entries: [], _pdfEntries: [] }, 0));
      return { skip: false, notFilled, filledZero, filledNormal };
    });
    if (result.skip) return;
    if (!result.notFilled || !result.notFilled.includes('-') || result.notFilled.includes('0 元'))
      throw new Error(`salary=null（沒填）應顯示「本月薪資：-」，實際：${result.notFilled}`);
    if (!result.filledZero || !result.filledZero.includes('0 元'))
      throw new Error(`salary=0（填0元）應顯示「本月薪資：0 元」，實際：${result.filledZero}`);
    if (!result.filledNormal || !result.filledNormal.includes('500 元'))
      throw new Error(`salary=500 應顯示「本月薪資：500 元」，實際：${result.filledNormal}`);
  });

  await test('T-SEC-69 executeTeacherBatchDelete() 批次刪除中間一筆失敗時，快取正確保留失敗項目、移除所有真正刪除成功的項目（不受陣列順序影響）', async () => {
    // 直接呼叫真正部署的 executeTeacherBatchDelete()（不重寫簡化版邏輯）。暫時覆寫
    // firebase_funcs.deleteDoc，讓「中間那一筆」（依 docRef.path 判斷）刻意拋出模擬
    // 錯誤、其餘完全不轉發給真正的 deleteDoc（合成資料用不存在的假 seatNo/semester/
    // ownerUid，這裡索性連呼叫都不轉發，確保不發出任何真正的網路請求）；同時暫時覆寫
    // loadTeacherJournals() 為 no-op，讓函式結尾「重新整理」發生之前，能讀到這次批次
    // 刪除本身寫回快取的中間狀態——這正是這次要驗證的行為，若讓真正的
    // loadTeacherJournals() 執行，快取會被立即整個覆蓋，測不到這行邏輯本身對不對。
    const result = await page.evaluate(async () => {
      if (typeof executeTeacherBatchDelete !== 'function' || typeof teacherJournalKey !== 'function') return { skip: true };
      if (typeof firebase_funcs === 'undefined' || !firebase_funcs.deleteDoc || typeof db === 'undefined') return { skip: true };

      const jA = { seatNo: '__t69a__', semester: '999-1', month: 1, ownerUid: '__t69uidA__', studentName: '測試甲' };
      const jB = { seatNo: '__t69b__', semester: '999-1', month: 1, ownerUid: '__t69uidB__', studentName: '測試乙' };
      const jC = { seatNo: '__t69c__', semester: '999-1', month: 1, ownerUid: '__t69uidC__', studentName: '測試丙' };
      const ctrl = { seatNo: '__t69ctrl__', semester: '999-1', month: 1, ownerUid: '__t69uidCtrl__', studentName: '對照組' };

      const origCache = window._teacherJournalsCache;
      const origLoadTeacherJournals = window.loadTeacherJournals;
      const origDeleteDoc = firebase_funcs.deleteDoc;

      window._teacherJournalsCache = [jA, jB, jC, ctrl];
      window.loadTeacherJournals = async () => {};
      firebase_funcs.deleteDoc = async (ref) => {
        if (ref && typeof ref.path === 'string' && ref.path.includes('__t69uidB__')) {
          throw new Error('模擬刪除失敗（測試用，非真實錯誤）');
        }
      };

      let cacheAfter = null, threw = null;
      try {
        await executeTeacherBatchDelete([jA, jB, jC]);
        cacheAfter = window._teacherJournalsCache;
      } catch (e) {
        threw = e.message;
      } finally {
        firebase_funcs.deleteDoc = origDeleteDoc;
        window.loadTeacherJournals = origLoadTeacherJournals;
        window._teacherJournalsCache = origCache;
        if (typeof closeModal === 'function') closeModal('t-batch-delete-modal');
      }

      if (!cacheAfter) return { skip: false, threw, cacheAfter: null };
      const remainingKeys = cacheAfter.map(j => teacherJournalKey(j.seatNo, j.semester, j.month));
      return {
        skip: false,
        threw,
        aRemoved: !remainingKeys.includes(teacherJournalKey('__t69a__', '999-1', 1)),
        bRemains: remainingKeys.includes(teacherJournalKey('__t69b__', '999-1', 1)),
        cRemoved: !remainingKeys.includes(teacherJournalKey('__t69c__', '999-1', 1)),
        ctrlRemains: remainingKeys.includes(teacherJournalKey('__t69ctrl__', '999-1', 1)),
      };
    });

    if (result.skip) return;
    if (result.threw) throw new Error(`executeTeacherBatchDelete() 執行時意外拋出例外：${result.threw}`);
    if (!result.aRemoved) throw new Error('第1筆（真正刪除成功）沒有從快取移除');
    if (!result.bRemains) throw new Error('第2筆（模擬刪除失敗）被錯誤地從快取移除——這正是 slice(0, success) 的bug：把失敗項目誤標成已刪除');
    if (!result.cRemoved) throw new Error('第3筆（真正刪除成功，但排在失敗項目之後）沒有從快取移除——這正是 slice(0, success) 的bug：漏標排在失敗項目之後的真正刪除成功項目');
    if (!result.ctrlRemains) throw new Error('對照組（不在這次刪除範圍內）被意外從快取移除，代表快取修剪邏輯可能誤傷範圍外的項目');
  });

  // ════════════════════════════════════════
  // T-SEC-70 ～ T-SEC-74　2026-09-03 新增：第1學期跨年（12月→隔年1月）月份排序錯誤
  // （使用者回報，對稱 student_test.js 的 S-SEC-61～64，見本檔案開頭 v39 changelog）
  // ════════════════════════════════════════
  // 背景：第1學期固定 7,8,9,10,11,12,1（隔年1月結束），1月數字最小、但時序上是整個
  // 學期最後一個月。任何直接用裸月份數字相減排序、或用 String(month).padStart(2,'0')
  // 後 localeCompare() 字串拼接排序的地方，只要資料同時橫跨12月與隔年1月，1月就會被
  // 排到跟時間順序相反的位置。修法新增共用純函式 monthOrderInSemester(semester, month)，
  // 取代 teacher.html 內 9 處排序。
  // ════════════════════════════════════════

  await test('T-SEC-70 monthOrderInSemester() 正確反映學期內月份的真實時序（1月在第1學期是最後一個月，不是數字最小的月份），並對缺失/非法 semester 防呆不拋例外', async () => {
    // 對稱 student_test.js 的 S-SEC-61（teacher.html 獨立一份同名函式）。
    const result = await page.evaluate(() => {
      if (typeof monthOrderInSemester !== 'function') return { skip: true };
      const sem1Order = [7,8,9,10,11,12,1].map(m => monthOrderInSemester('115-1', m));
      const sem2Order = [2,3,4,5,6].map(m => monthOrderInSemester('115-2', m));
      let undefinedThrew = false, nullThrew = false;
      try { monthOrderInSemester(undefined, 7); } catch (e) { undefinedThrew = true; }
      try { monthOrderInSemester(null, 7); } catch (e) { nullThrew = true; }
      return {
        skip: false,
        sem1Order,
        sem2Order,
        janAfterDec: monthOrderInSemester('115-1', 1) > monthOrderInSemester('115-1', 12),
        julyIsFirst: monthOrderInSemester('115-1', 7) === 0,
        unknownMonth: monthOrderInSemester('115-1', 99),
        undefinedThrew,
        nullThrew,
      };
    });
    if (result.skip) return;
    const strictlyIncreasing = arr => arr.every((v, i) => i === 0 || v > arr[i - 1]);
    if (!strictlyIncreasing(result.sem1Order))
      throw new Error(`第1學期依 7,8,9,10,11,12,1 這個時序取值應該嚴格遞增，實際：${JSON.stringify(result.sem1Order)}`);
    if (!strictlyIncreasing(result.sem2Order))
      throw new Error(`第2學期依 2,3,4,5,6 這個時序取值應該嚴格遞增，實際：${JSON.stringify(result.sem2Order)}`);
    if (!result.janAfterDec)
      throw new Error('1月在第1學期的時序位置應該晚於12月（1月是隔年1月，是整個學期最後一個月）——這正是本次要修正的核心bug：1月的數字比12月小，但時序上排在後面');
    if (!result.julyIsFirst)
      throw new Error('7月應該是第1學期時序位置0（第一個月）');
    if (result.unknownMonth !== 99)
      throw new Error(`不屬於該學期的月份應回傳99（排到最後而不是讓排序整個出錯），實際：${result.unknownMonth}`);
    if (result.undefinedThrew)
      throw new Error('semester 為 undefined 時 monthOrderInSemester() 不應該拋出例外——呼叫端可能未加 ||\'\' 防呆直接傳入 a.semester，拋例外會讓整個 .sort() 連帶失敗，比原本排序跑掉更嚴重');
    if (result.nullThrew)
      throw new Error('semester 為 null 時 monthOrderInSemester() 同樣不應該拋出例外');
  });

  await test('T-SEC-71 getTeacherJournalMonthRangeLabel() 批次選取範圍橫跨12月與隔年1月時，範圍標籤正確顯示「12月~隔年1月」而非顛倒（使用者原始回報的bug情境）', async () => {
    // 對稱 student_test.js 的 S-SEC-62。
    const result = await page.evaluate(() => {
      if (typeof getTeacherJournalMonthRangeLabel !== 'function') return { skip: true };
      const decJanLabel = getTeacherJournalMonthRangeLabel([
        { semester: '115-1', month: 12 },
        { semester: '115-1', month: 1 },
      ]);
      const fullSemLabel = getTeacherJournalMonthRangeLabel(
        [7,8,9,10,11,12,1].map(m => ({ semester: '115-1', month: m }))
      );
      return { skip: false, decJanLabel, fullSemLabel };
    });
    if (result.skip) return;
    if (result.decJanLabel !== '2026/12~2027/1，共2筆')
      throw new Error(`只選12月＋1月時範圍標籤應為「2026/12~2027/1，共2筆」，實際：「${result.decJanLabel}」——使用者原始回報的bug是顯示成顛倒的「2027/1~2026/12」`);
    if (result.fullSemLabel !== '2026/7~2027/1，共7筆')
      throw new Error(`整個第1學期(7~1月)全選時範圍標籤應為「2026/7~2027/1，共7筆」，實際：「${result.fullSemLabel}」`);
  });

  await test('T-SEC-72 filterAndSortJournals()（月記總覽）在學期橫跨12月與隔年1月時，各排序模式的月份時序正確', async () => {
    // filterAndSortJournals(journals, startStr, endStr, search, sortMode) 不碰 Firestore，可安全
    // 直接呼叫本體驗證。v45 起預設模式為 month-desc，這裡一律明確傳入模式，不依賴頁面當下
    // 選單狀態。三組斷言各自能區分「依學期時序」與「裸數字／字串比較」：
    //   month-asc  7,12,1（裸數字遞增會是 1,7,12）
    //   month-desc 1,12,7（裸數字遞減會是 12,7,1）
    //   seat       同座號時依月份時序 7,12,1
    const result = await page.evaluate(() => {
      if (typeof filterAndSortJournals !== 'function') return { skip: true };
      const journals = [7, 12, 1].map(m => ({ semester: '999-1', seatNo: '01', month: m }));
      const run = mode => filterAndSortJournals(journals, '', '', '', mode).map(j => j.month).join(',');
      const defOpt = document.querySelector('#t-journals-sort option[selected]');
      return { skip: false, asc: run('month-asc'), desc: run('month-desc'), seat: run('seat'), defaultOpt: defOpt ? defOpt.value : null };
    });
    if (result.skip) return;
    if (result.asc !== '7,12,1')
      throw new Error(`month-asc 同一學期內應依時序排序為 7,12,1，實際：${result.asc}——若為 1,7,12 代表退回裸數字比較`);
    if (result.desc !== '1,12,7')
      throw new Error(`month-desc 同一學期內應依時序倒序為 1,12,7，實際：${result.desc}——若為 12,7,1 代表退回裸數字比較`);
    if (result.seat !== '7,12,1')
      throw new Error(`seat 模式同座號時應依月份時序排序為 7,12,1，實際：${result.seat}`);
    if (result.defaultOpt !== 'month-desc')
      throw new Error(`排序選單的預設選項應為 month-desc（最新月份在前），實際：${result.defaultOpt}`);
  });

  await test('T-SEC-83 sortJournalsBy() 四種模式順序正確、缺時間資料有退回規則、不更動傳入陣列', async () => {
    // 純函式，不碰 Firestore／DOM，可安全真執行。合成資料刻意讓四種模式的結果兩兩不同：
    //   A 115-1/9月 更新10-02  B 115-1/7月 無updatedAt（退回繳交07-20）  C 115-1/12月 更新09-10
    //   D 114-2/6月 更新10-15（舊月份最近被改）  E 115-1/8月 兩種時間都沒有（排最後）
    const result = await page.evaluate(() => {
      if (typeof sortJournalsBy !== 'function') return { skip: true };
      const J = [
        { id: 'A', semester: '115-1', month: 9,  seatNo: '02', submittedAt: '2026-09-05T10:00:00', updatedAt: '2026-10-02T10:00:00' },
        { id: 'B', semester: '115-1', month: 7,  seatNo: '01', submittedAt: '2026-07-20T10:00:00' },
        { id: 'C', semester: '115-1', month: 12, seatNo: '10', submittedAt: '2026-12-01T10:00:00', updatedAt: '2026-09-10T10:00:00' },
        { id: 'D', semester: '114-2', month: 6,  seatNo: '01', submittedAt: '2026-08-30T10:00:00', updatedAt: '2026-10-15T10:00:00' },
        { id: 'E', semester: '115-1', month: 8,  seatNo: '03' }
      ];
      const run = mode => sortJournalsBy(J, mode).map(j => j.id).join(',');
      return { skip: false, desc: run('month-desc'), asc: run('month-asc'), updated: run('updated'), submitted: run('submitted'), dflt: run(undefined), input: J.map(j => j.id).join(',') };
    });
    if (result.skip) return;
    const exp = { desc: 'C,A,E,B,D', asc: 'D,B,E,A,C', updated: 'D,A,C,B,E', submitted: 'C,A,D,B,E' };
    for (const k of Object.keys(exp))
      if (result[k] !== exp[k]) throw new Error(`sortJournalsBy 模式 ${k} 應為 ${exp[k]}，實際：${result[k]}`);
    if (result.dflt !== exp.desc) throw new Error(`未指定模式時應等同 month-desc（${exp.desc}），實際：${result.dflt}`);
    if (result.input !== 'A,B,C,D,E') throw new Error(`sortJournalsBy 不應更動傳入的陣列，實際順序變成：${result.input}`);
  });

  await test('T-SEC-73 renderSalaryStatsFromCache()「薪資明細」表格在同一學生橫跨12月與隔年1月時，月份排序時序正確', async () => {
    // 比照既有 T-SEC-59：直接呼叫真正部署的 renderSalaryStatsFromCache()，暫時覆寫它
    // 下游會呼叫的5個渲染函式為 no-op、以及 getSelectedCompanies()（讀真實頁面上的
    // 公司核取方塊，會把合成公司名濾掉），呼叫結束後即時還原。
    const result = await page.evaluate(() => {
      if (typeof renderSalaryStatsFromCache !== 'function') return { skip: true };
      const origFocus = window.renderSalaryFocus;
      const origAlerts = window.renderSalaryAlerts;
      const origLine = window.renderSalaryLineChart;
      const origBar = window.renderSalaryBarChart;
      const origSwitch = window.switchSalaryDetailTab;
      const origGetSelectedCompanies = window.getSelectedCompanies;
      try {
        window.renderSalaryFocus = () => {};
        window.renderSalaryAlerts = () => {};
        window.renderSalaryLineChart = () => {};
        window.renderSalaryBarChart = () => {};
        window.switchSalaryDetailTab = () => {};
        window.getSelectedCompanies = () => null;

        const journals = [7, 12, 1].map(m => ({ seatNo: '01', semester: '999-1', studentName: '測試生', company: 'A公司', month: m, salary: 30000 }));
        const cache = { allActiveJournals: journals, salaryJournals: journals, stuCompanyMap: {}, stuInfoMap: {} };
        renderSalaryStatsFromCache(cache);
        const html = document.getElementById('salary-detail-table').innerHTML;
        return {
          skip: false,
          idx7: html.indexOf('7月'),
          idx12: html.indexOf('12月'),
          idx1: html.indexOf('1月'),
        };
      } finally {
        window.renderSalaryFocus = origFocus;
        window.renderSalaryAlerts = origAlerts;
        window.renderSalaryLineChart = origLine;
        window.renderSalaryBarChart = origBar;
        window.switchSalaryDetailTab = origSwitch;
        window.getSelectedCompanies = origGetSelectedCompanies;
      }
    });
    if (result.skip) return;
    if (!(result.idx7 >= 0 && result.idx7 < result.idx12 && result.idx12 < result.idx1))
      throw new Error(`「薪資明細」表格月份排序應為 7月→12月→1月（時序），實際位置：7月=${result.idx7}, 12月=${result.idx12}, 1月=${result.idx1}——若1月排最前面，代表又退回裸座號+padStart字串排序`);
  });

  await test('T-SEC-75 renderSalaryStatsFromCache()「薪資明細」表格座號欄位在跨學期同座號撞號時正確加註學期（沿用「學生薪資總覽」已算好的 collidingSeatNos），沒撞號時維持裸座號', async () => {
    // 2026-09-03 新增：使用者回報「薪資明細」表格座號欄位原本沒有沿用同一函式裡
    // 已經算好的 collidingSeatNos，跨學期同座號的兩位不同學生在這張表上會顯示成
    // 看起來像同一人的兩筆紀錄。修法只是把座號欄位改呼叫 seatDisplayWithSemester()，
    // 跟「學生薪資總覽」表格（studentMap 那份）用同一份撞號偵測結果，比照既有
    // T-SEC-73 的覆寫/還原模式，額外驗證座號欄位本身的顯示格式。
    const result = await page.evaluate(() => {
      if (typeof renderSalaryStatsFromCache !== 'function') return { skip: true };
      const origFocus = window.renderSalaryFocus;
      const origAlerts = window.renderSalaryAlerts;
      const origLine = window.renderSalaryLineChart;
      const origBar = window.renderSalaryBarChart;
      const origSwitch = window.switchSalaryDetailTab;
      const origGetSelectedCompanies = window.getSelectedCompanies;
      try {
        window.renderSalaryFocus = () => {};
        window.renderSalaryAlerts = () => {};
        window.renderSalaryLineChart = () => {};
        window.renderSalaryBarChart = () => {};
        window.switchSalaryDetailTab = () => {};
        window.getSelectedCompanies = () => null;

        // 座號01橫跨114-2／115-1兩學期（真撞號，兩個不同學生）；座號02只在115-1
        // 出現（無撞號，對照組，確認修法沒有誤傷正常情境）。
        const journals = [
          { seatNo: '01', semester: '114-2', studentName: '甲同學', company: 'A公司', month: 6, salary: 28000 },
          { seatNo: '01', semester: '115-1', studentName: '乙同學', company: 'B公司', month: 7, salary: 30000 },
          { seatNo: '02', semester: '115-1', studentName: '丙同學', company: 'C公司', month: 7, salary: 32000 },
        ];
        const cache = { allActiveJournals: journals, salaryJournals: journals, stuCompanyMap: {}, stuInfoMap: {} };
        renderSalaryStatsFromCache(cache);
        const html = document.getElementById('salary-detail-table').innerHTML;
        return { skip: false, html };
      } finally {
        window.renderSalaryFocus = origFocus;
        window.renderSalaryAlerts = origAlerts;
        window.renderSalaryLineChart = origLine;
        window.renderSalaryBarChart = origBar;
        window.switchSalaryDetailTab = origSwitch;
        window.getSelectedCompanies = origGetSelectedCompanies;
      }
    });
    if (result.skip) return;
    if (!result.html.includes('01（114-2）'))
      throw new Error(`座號01在114-2學期那筆應顯示加註「01（114-2）」，實際HTML片段：${result.html.slice(0, 400)}`);
    if (!result.html.includes('01（115-1）'))
      throw new Error(`座號01在115-1學期那筆應顯示加註「01（115-1）」，實際HTML片段：${result.html.slice(0, 400)}`);
    if (!/<td>02<\/td>/.test(result.html))
      throw new Error('座號02沒有跟其他學期撞號，應該維持裸座號「02」顯示，不應該被誤加註學期');
  });

  await test('T-SEC-74 loadTeacherDashboard()（已逾期未達標／跨月待複審）／exportAllStatsExcel()／exportSemesterPDF()／exportStudentPDF() 皆已改用 monthOrderInSemester() 排序月份，不再殘留跨年月份排序錯誤的裸數字或字串拼接寫法', async () => {
    // 這幾個函式會讀 Firestore／DOM 且函式體龐大，比照既有 T-SEC-53／T-SEC-62 取捨，
    // 不貿然真執行覆寫全域函式，改用靜態原始碼比對（codeOnly() 過濾註解，同陷阱19
    // 既有做法）。分別針對每個函式內部實際的排序寫法定位，而非泛用的一次性 regex，
    // 避免其中一處被誤改壞、卻被另一處仍存在的 monthOrderInSemester() 呼叫蓋過去。
    const result = await page.evaluate(() => {
      const fnNames = ['loadTeacherDashboard', 'exportAllStatsExcel', 'exportSemesterPDF', 'exportStudentPDF'];
      if (fnNames.some(name => typeof window[name] !== 'function')) return { skip: true };
      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');

      const dash = codeOnly(loadTeacherDashboard.toString());
      const excel = codeOnly(exportAllStatsExcel.toString());
      const semPdf = codeOnly(exportSemesterPDF.toString());
      const stuPdf = codeOnly(exportStudentPDF.toString());

      return {
        skip: false,
        dashOverdueOk: /overdueGroupsRaw\.sort\(\(a,\s*b\)\s*=>\s*monthOrderInSemester\(sem,\s*a\.month\)\s*-\s*monthOrderInSemester\(sem,\s*b\.month\)\)/.test(dash),
        dashCrossMonthOk: /crossMonthMap\)\.sort\(\(a,\s*b\)\s*=>[\s\S]{0,300}monthOrderInSemester\(b\.semester,b\.month\)\s*-\s*monthOrderInSemester\(a\.semester,a\.month\)/.test(dash),
        excelMainSortOk: /\(a\.seatNo\|\|''\)\.localeCompare\(b\.seatNo\|\|''\)\s*\|\|\s*monthOrderInSemester\(a\.semester,a\.month\)-monthOrderInSemester\(b\.semester,b\.month\)/.test(excel),
        excelJournalListOk: /journalListSource\.sort\(\(a,b\)=>\(a\.seatNo\|\|''\)\.localeCompare\(b\.seatNo\|\|''\)\s*\|\|\s*monthOrderInSemester/.test(excel),
        semPdfOk: /journals\.sort\(\(a,b\)\s*=>\s*\(a\.seatNo\|\|''\)\.localeCompare\(b\.seatNo\|\|''\)\s*\|\|\s*monthOrderInSemester/.test(semPdf),
        stuPdfOk: /\.sort\(\(a,b\)\s*=>\s*\(a\.semester\|\|''\)\.localeCompare\(b\.semester\|\|''\)\s*\|\|\s*monthOrderInSemester\(a\.semester,a\.month\)-monthOrderInSemester\(b\.semester,b\.month\)\)/.test(stuPdf),
        anyHasPadStartMonth: [dash, excel, semPdf, stuPdf].some(fnStr => /String\s*\(\s*[ab]\.month\s*\)\s*\.padStart/.test(fnStr)),
        anyHasNaiveMonthSub: [dash, excel, semPdf, stuPdf].some(fnStr => /(^|[^a-zA-Z_.])[ab]\.month\s*-\s*[ab]\.month([^a-zA-Z_]|$)/.test(fnStr)),
      };
    });
    if (result.skip) return;
    if (!result.dashOverdueOk)
      throw new Error('loadTeacherDashboard()「已逾期未達標」（overdueGroupsRaw）排序找不到 monthOrderInSemester(sem, a.month)-monthOrderInSemester(sem, b.month) 比較式');
    if (!result.dashCrossMonthOk)
      throw new Error('loadTeacherDashboard()「跨月待複審」（crossMonthMap）排序找不到對應的 monthOrderInSemester() 比較式');
    if (!result.excelMainSortOk)
      throw new Error('exportAllStatsExcel() 主要 journals 排序找不到 monthOrderInSemester() 比較式，可能又退回字串拼接排序');
    if (!result.excelJournalListOk)
      throw new Error('exportAllStatsExcel() Excel「月記清單」工作表排序找不到 monthOrderInSemester() 比較式');
    if (!result.semPdfOk)
      throw new Error('exportSemesterPDF() 排序找不到 monthOrderInSemester() 比較式');
    if (!result.stuPdfOk)
      throw new Error('exportStudentPDF() 排序找不到 monthOrderInSemester() 比較式');
    if (result.anyHasPadStartMonth)
      throw new Error('這幾個函式裡仍殘留 String(month).padStart() 字串拼接排序寫法');
    if (result.anyHasNaiveMonthSub)
      throw new Error('這幾個函式裡仍殘留裸月份數字相減排序寫法（a.month-b.month）');
  });


  // ════════════════════════════════════════
  // T-SEC-76  2026-09-05 新增：renderSalaryLineChart() 手機版圖例假捲軸 scroll 監聽器
  // 疊加修復（與 student_test.js 的 S-SEC-66 對稱，使用者自行稽核發現）
  // ════════════════════════════════════════
  // 背景見檔頭 v41 changelog：legendEl 是永久節點，renderSalaryLineChart() 每次重跑
  // 都用 addEventListener('scroll', updateThumb) 再疊加一個新的監聽器、從未清除。已
  // 改用 legendEl.onscroll = updateThumb（DOM Level 0 屬性指派）取代。
  // ════════════════════════════════════════

  await test('T-SEC-76 renderSalaryLineChart() 手機版圖例假捲軸的 scroll 監聽器每次重繪不再疊加', async () => {
    // 直接呼叫 renderSalaryLineChart()（不透過 renderSalaryStatsFromCache()，這個
    // 函式本身簽名是 (journals, stuCompanyMap)，可以獨立呼叫，不需要覆寫下游渲染
    // 函式）。isMobile 分支判斷讀的是 window.innerWidth，比照專案既有「暫時覆寫全域
    // 依賴、結束後還原」慣例（見 T-SEC-59 覆寫 getSelectedCompanies() 的做法）強制
    // 模擬手機寬度觸發這個分支。
    //
    // 跟 S-SEC-66 那 3 處不同：這裡的 track／thumb／legendEl 都是永久節點，
    // updateThumb 讀的是呼叫當下即時的 scrollTop 等屬性，不會有「handler 停在舊節點」
    // 的退化風險，所以這裡只需要驗證疊加是否消失，不需要額外驗證「最新一次」正確性
    // 那一半。
    const result = await page.evaluate(() => {
      if (typeof renderSalaryLineChart !== 'function') return { skip: true };
      const legendEl = document.getElementById('salary-line-chart-legend');
      if (!legendEl) return { skip: true };

      const origDesc = Object.getOwnPropertyDescriptor(window, 'innerWidth');
      Object.defineProperty(window, 'innerWidth', { value: 500, configurable: true });

      let scrollAddCount = 0;
      const origAdd = legendEl.addEventListener.bind(legendEl);
      legendEl.addEventListener = function(type, ...args) {
        if (type === 'scroll') scrollAddCount++;
        return origAdd(type, ...args);
      };

      const journals = [
        { seatNo: '01', semester: '999-1', month: 8, salary: 30000, company: 'A公司' },
        { seatNo: '02', semester: '999-1', month: 9, salary: 40000, company: 'A公司' },
      ];
      try {
        for (let i = 0; i < 3; i++) renderSalaryLineChart(journals, {});
      } finally {
        legendEl.addEventListener = origAdd;
        if (origDesc) Object.defineProperty(window, 'innerWidth', origDesc);
      }

      return { skip: false, scrollAddCount, onscrollBound: typeof legendEl.onscroll === 'function' };
    });
    if (result.skip) return;
    if (result.scrollAddCount > 1)
      throw new Error(`legendEl 的 scroll 監聽器在3次重繪後被綁了 ${result.scrollAddCount} 次，應該最多1次（疊加沒有被修好）`);
    if (!result.onscrollBound)
      throw new Error('legendEl.onscroll 沒有被正確綁定——可能改用了其他寫法但沒有實際生效');
  });

  // ════════════════════════════════════════
  // T-SEC-77／T-SEC-78  2026-09-06 新增：add-student-modal 開啟競態修復
  // （使用者稽核 comment-modal 後要求比照角度查其餘 Modal，發現 editStudent() 有
  // 結構不同、嚴重度較低的同類問題；完整背景見檔頭 v42 changelog）
  // ════════════════════════════════════════
  // editStudent() 內部 await getRosterForSelectedTerm() 有非同步空窗，原本 await
  // 後無條件覆寫表單欄位。已改用 requestToken 手法（同 openCommentModal()），
  // editStudent() 與 openAddStudentModal() 共用全域 _addStudentModalRequestToken，
  // await 結束後先確認 token 是否仍是自己那個，不是就放棄、不寫欄位也不重開 Modal。
  // ════════════════════════════════════════

  await test('T-SEC-77 editStudent() 快速切換兩位不同學生時，較慢回來的舊請求不會覆蓋較快回來的新選擇', async () => {
    // 測試手法：暫時覆寫 getRosterForSelectedTerm()，用呼叫次數控制回應延遲——
    // 第一次呼叫（對應「先點、座號01」）刻意回應較慢（60ms），第二次呼叫（對應
    // 「後點、座號02」）回應較快（10ms），模擬「先點的請求反而晚到」這個最容易
    // 觸發 bug 的順序。同時覆寫 openModal() 記錄呼叫次數，藉此確認舊請求真的完全
    // 放棄、不會連「重新彈出 Modal」都做了一次（不只檢查欄位內容，也檢查副作用
    // 有沒有被正確攔下）。
    const result = await page.evaluate(async () => {
      if (typeof editStudent !== 'function' || typeof openAddStudentModal !== 'function') return { skip: true };
      const modal = document.getElementById('add-student-modal');
      const fieldIds = ['add-seat', 'add-student-id', 'add-name', 'add-company', 'add-google-email'];
      if (!modal || fieldIds.some(id => !document.getElementById(id))) return { skip: true };

      const origGetRoster = window.getRosterForSelectedTerm;
      const origOpenModal = window.openModal;
      const savedValues = {};
      fieldIds.forEach(id => { savedValues[id] = document.getElementById(id).value; });
      const savedEditId = modal.dataset.editId;
      const savedPhotoUrl = modal.dataset.photoUrl;

      try {
        const openModalCalls = [];
        window.openModal = (id) => { openModalCalls.push(id); };

        const roster = [
          { seatNo: '01', studentId: 'S01', name: '學生甲', company: 'A公司', email: '', photoUrl: '' },
          { seatNo: '02', studentId: 'S02', name: '學生乙', company: 'B公司', email: '', photoUrl: '' },
        ];
        let callCount = 0;
        window.getRosterForSelectedTerm = () => {
          callCount++;
          const delay = callCount === 1 ? 60 : 10;
          return new Promise(resolve => setTimeout(() => resolve(roster), delay));
        };

        // 模擬老師快速連點：先點座號01「編輯」，緊接著點座號02「編輯」——兩個
        // 呼叫幾乎同時發出，01先發但60ms才回，02後發卻10ms就回。
        const p1 = editStudent('01');
        const p2 = editStudent('02');
        await Promise.all([p1, p2]);

        return {
          skip: false,
          seatField: document.getElementById('add-seat').value,
          nameField: document.getElementById('add-name').value,
          companyField: document.getElementById('add-company').value,
          editId: modal.dataset.editId,
          openModalCalls,
        };
      } finally {
        window.getRosterForSelectedTerm = origGetRoster;
        window.openModal = origOpenModal;
        fieldIds.forEach(id => { document.getElementById(id).value = savedValues[id]; });
        modal.dataset.editId = savedEditId || '';
        modal.dataset.photoUrl = savedPhotoUrl || '';
      }
    });
    if (result.skip) return;
    if (result.nameField !== '學生乙' || result.seatField !== '02' || result.companyField !== 'B公司')
      throw new Error(`較慢回來的座號01舊請求覆蓋了較快回來的座號02新選擇——欄位顯示 seat=${result.seatField} name=${result.nameField} company=${result.companyField}，預期應維持座號02（學生乙）`);
    if (result.editId !== '02')
      throw new Error(`modal.dataset.editId 應為 02（最新一次點擊），實際是「${result.editId}」`);
    if (result.openModalCalls.length !== 1)
      throw new Error(`openModal() 應該只被呼叫 1 次（來自座號02這次），實際被呼叫 ${result.openModalCalls.length} 次——多出來的呼叫代表已經放棄的舊請求仍然重新彈出了 Modal`);
  });

  await test('T-SEC-78 editStudent() 查詢尚未回來時若改點「新增學生」，稍後才回來的舊資料不會覆蓋乾淨的新增表單', async () => {
    // 同一套 requestToken 機制的另一個情境：openAddStudentModal()（新增學生，全
    // 同步）呼叫時也會換一個新 token，讓正在飛行中的 editStudent() 作廢。驗證的是
    // 「舊的 editStudent() 回呼不會把已經清空、準備讓老師填寫新學生資料的表單，
    // 悄悄改填回舊學生的資料」。
    const result = await page.evaluate(async () => {
      if (typeof editStudent !== 'function' || typeof openAddStudentModal !== 'function') return { skip: true };
      const modal = document.getElementById('add-student-modal');
      const fieldIds = ['add-seat', 'add-student-id', 'add-name', 'add-company', 'add-google-email'];
      if (!modal || fieldIds.some(id => !document.getElementById(id))) return { skip: true };

      const origGetRoster = window.getRosterForSelectedTerm;
      const origOpenModal = window.openModal;
      const savedValues = {};
      fieldIds.forEach(id => { savedValues[id] = document.getElementById(id).value; });
      const savedEditId = modal.dataset.editId;
      const savedPhotoUrl = modal.dataset.photoUrl;

      try {
        const openModalCalls = [];
        window.openModal = (id) => { openModalCalls.push(id); };

        const roster = [{ seatNo: '01', studentId: 'S01', name: '學生甲', company: 'A公司', email: '', photoUrl: '' }];
        window.getRosterForSelectedTerm = () => new Promise(resolve => setTimeout(() => resolve(roster), 60));

        // 老師點了座號01的「編輯」（尚未回來），改變主意改點「新增學生」
        const p1 = editStudent('01');
        openAddStudentModal(); // 同步執行：立刻清空欄位＋換新 token＋openModal
        await p1; // 等座號01那個較慢的舊請求真的回來（若沒被擋下，會在這裡覆寫欄位）

        return {
          skip: false,
          seatField: document.getElementById('add-seat').value,
          nameField: document.getElementById('add-name').value,
          editId: modal.dataset.editId,
          openModalCalls,
        };
      } finally {
        window.getRosterForSelectedTerm = origGetRoster;
        window.openModal = origOpenModal;
        fieldIds.forEach(id => { document.getElementById(id).value = savedValues[id]; });
        modal.dataset.editId = savedEditId || '';
        modal.dataset.photoUrl = savedPhotoUrl || '';
      }
    });
    if (result.skip) return;
    if (result.nameField !== '' || result.seatField !== '')
      throw new Error(`點了「新增學生」之後，較慢回來的舊 editStudent(01) 請求仍然把表單填回舊學生資料——seat=${result.seatField} name=${result.nameField}，預期應維持空白（新增學生表單）`);
    if (result.editId !== '')
      throw new Error(`modal.dataset.editId 應維持空字串（新增學生，不是編輯），實際是「${result.editId}」`);
    if (result.openModalCalls.length !== 1)
      throw new Error(`openModal() 應該只被呼叫 1 次（來自「新增學生」這次），實際被呼叫 ${result.openModalCalls.length} 次——多出來的呼叫代表已經放棄的舊 editStudent() 請求仍然重新彈出了 Modal`);
  });

  // ════════════════════════════════════════
  // T-SEC-79／T-SEC-80  2026-09-06 新增：comment-modal（openCommentModal()／
  // _openCommentModalWithUid()）開啟競態修復——這輪稽核最初的起點，這裡才是
  // 真正補上修法與測試的地方（T-SEC-77／T-SEC-78 是查其餘 Modal 時，比照這裡
  // 同一套手法先補的 add-student-modal）。完整背景見 AI_CONTEXT_狀態.md 第
  // 三十五節。
  // ════════════════════════════════════════
  // openCommentModal() 點擊當下同步把 _currentCommentJournal（saveTeacherComment()
  // 存檔時實際會用到的目標）蓋成最新一次點擊的學生，但 _openCommentModalWithUid()
  // 的 getDoc().then()／.catch() 回呼原本無條件覆寫畫面。已改用 requestToken 手法
  // ——token 直接存進 _currentCommentJournal 本身，.then()／.catch() 寫畫面前都先
  // 比對 _currentCommentJournal?.requestToken 是否仍是自己這次拿到的那個。
  // ════════════════════════════════════════

  await test('T-SEC-79 openCommentModal() 快速切換兩位不同學生時，較慢回來的舊查詢不會覆蓋較快回來的新選擇（避免評語存錯人）', async () => {
    // 測試手法：暫時覆寫 firebase_funcs.getDoc（比照既有 T-SEC-69 對
    // firebase_funcs.deleteDoc 的做法），用呼叫次數控制回應延遲——第一次呼叫
    // （對應「先點、座號__t79a__」）刻意回應較慢（60ms），第二次呼叫（對應
    // 「後點、座號__t79b__」）回應較快（10ms），模擬「先點的請求反而晚到」這個
    // 最容易觸發 bug 的順序。用真正的 firebase_funcs.doc() 建構的 DocumentReference
    // 的 .path 判斷這次查詢是哪位學生，不用另外重寫比對邏輯。同時覆寫
    // window.openModal 記錄呼叫次數，確認舊查詢真的完全放棄、不會連「重新彈出
    // Modal」都做了一次。
    const result = await page.evaluate(async () => {
      if (typeof openCommentModal !== 'function' || typeof _openCommentModalWithUid !== 'function') return { skip: true };
      if (typeof firebase_funcs === 'undefined' || !firebase_funcs.getDoc || typeof db === 'undefined') return { skip: true };
      const infoEl = document.getElementById('comment-modal-info');
      const textareaEl = document.getElementById('comment-modal-textarea');
      if (!infoEl || !textareaEl) return { skip: true };

      const savedCurrentCommentJournal = _currentCommentJournal;
      const savedInfoHtml = infoEl.innerHTML;
      const savedTextarea = textareaEl.value;
      const origGetDoc = firebase_funcs.getDoc;
      const origOpenModal = window.openModal;

      try {
        const openModalCalls = [];
        window.openModal = (id) => { openModalCalls.push(id); };

        let callCount = 0;
        firebase_funcs.getDoc = (ref) => {
          callCount++;
          const delay = callCount === 1 ? 60 : 10;
          const isFirstStudent = ref && typeof ref.path === 'string' && ref.path.includes('__t79uidA__');
          const data = isFirstStudent
            ? { studentName: '學生甲T79', teacherComment: '', studentReply: '' }
            : { studentName: '學生乙T79', teacherComment: '', studentReply: '' };
          return new Promise(resolve => setTimeout(() => resolve({ exists: () => true, data: () => data }), delay));
        };

        // 模擬老師快速連點：先點座號__t79a__的「留評語」（60ms才回），緊接著點
        // 座號__t79b__（10ms就回）
        openCommentModal('__t79a__', '999-1', 1, '__t79uidA__');
        openCommentModal('__t79b__', '999-1', 1, '__t79uidB__');

        // 等最慢的那個（60ms）也有機會回來
        await new Promise(r => setTimeout(r, 150));

        return {
          skip: false,
          infoHtml: infoEl.innerHTML,
          targetSeatNo: _currentCommentJournal ? _currentCommentJournal.seatNo : null,
          openModalCalls,
        };
      } finally {
        firebase_funcs.getDoc = origGetDoc;
        window.openModal = origOpenModal;
        _currentCommentJournal = savedCurrentCommentJournal;
        infoEl.innerHTML = savedInfoHtml;
        textareaEl.value = savedTextarea;
      }
    });
    if (result.skip) return;
    if (result.targetSeatNo !== '__t79b__')
      throw new Error(`_currentCommentJournal 應該是最新一次點擊的座號 __t79b__（實際存檔目標），實際是「${result.targetSeatNo}」`);
    if (!result.infoHtml.includes('學生乙T79') || result.infoHtml.includes('學生甲T79'))
      throw new Error(`畫面顯示的學生資訊應該是座號__t79b__（學生乙T79），較慢回來的座號__t79a__舊查詢不該覆蓋畫面——實際畫面內容：${result.infoHtml}`);
    if (result.openModalCalls.length !== 1)
      throw new Error(`openModal() 應該只被呼叫 1 次（來自座號__t79b__這次成功查詢），實際被呼叫 ${result.openModalCalls.length} 次——多出來的呼叫代表已經放棄的舊查詢仍然重新彈出了 Modal`);
  });

  await test('T-SEC-80 openCommentModal() 較慢的舊查詢失敗（.catch()分支）時，不會清空已經由較快的新查詢顯示出來的內容', async () => {
    // 驗證 .catch() 分支也有同一道 requestToken 守門，不是只有 .then() 分支有
    // 補（兩個分支各自獨立判斷，其中一個漏補，這條測試才抓得到）。手法：第一次
    // getDoc() 呼叫（座號__t80a__，先點）刻意讓它 60ms 後「失敗」（reject，模擬
    // 網路錯誤/逾時）；第二次呼叫（座號__t80b__，後點）10ms 後成功，帶有評語文字
    // 與學生回覆內容。等座號__t80a__那個較慢、最終會失敗的查詢也回來後，驗證畫面
    // 沒有被它的 .catch() 分支清空。
    const result = await page.evaluate(async () => {
      if (typeof openCommentModal !== 'function' || typeof _openCommentModalWithUid !== 'function') return { skip: true };
      if (typeof firebase_funcs === 'undefined' || !firebase_funcs.getDoc || typeof db === 'undefined') return { skip: true };
      const textareaEl = document.getElementById('comment-modal-textarea');
      const replyBlock = document.getElementById('comment-modal-student-reply');
      if (!textareaEl || !replyBlock) return { skip: true };

      const savedCurrentCommentJournal = _currentCommentJournal;
      const savedTextarea = textareaEl.value;
      const savedReplyDisplay = replyBlock.style.display;
      const savedReplyHtml = replyBlock.innerHTML;
      const origGetDoc = firebase_funcs.getDoc;
      const origOpenModal = window.openModal;

      try {
        const openModalCalls = [];
        window.openModal = (id) => { openModalCalls.push(id); };

        let callCount = 0;
        firebase_funcs.getDoc = (ref) => {
          callCount++;
          if (callCount === 1) {
            // 座號__t80a__（先點）：60ms後查詢「失敗」
            return new Promise((resolve, reject) => setTimeout(() => reject(new Error('模擬查詢失敗（測試用，非真實錯誤）')), 60));
          }
          // 座號__t80b__（後點）：10ms後查詢成功，帶評語與學生回覆
          return new Promise(resolve => setTimeout(() => resolve({
            exists: () => true,
            data: () => ({ studentName: '學生乙T80', teacherComment: '既有評語內容T80', studentReply: '學生的回覆內容T80' })
          }), 10));
        };

        // 老師點了座號__t80a__的「留評語」（尚未回來），很快改點座號__t80b__
        openCommentModal('__t80a__', '999-1', 1, '__t80uidA__');
        openCommentModal('__t80b__', '999-1', 1, '__t80uidB__');

        // 等座號__t80a__那個較慢、最終會失敗的查詢也有機會回來
        await new Promise(r => setTimeout(r, 150));

        return {
          skip: false,
          textareaValue: textareaEl.value,
          replyDisplay: replyBlock.style.display,
          openModalCalls,
        };
      } finally {
        firebase_funcs.getDoc = origGetDoc;
        window.openModal = origOpenModal;
        _currentCommentJournal = savedCurrentCommentJournal;
        textareaEl.value = savedTextarea;
        replyBlock.style.display = savedReplyDisplay;
        replyBlock.innerHTML = savedReplyHtml;
      }
    });
    if (result.skip) return;
    if (result.textareaValue !== '既有評語內容T80')
      throw new Error(`座號__t80a__查詢失敗（.catch()分支）不該把已經由座號__t80b__成功顯示的評語文字清空——實際文字框內容：「${result.textareaValue}」`);
    if (result.replyDisplay !== 'block')
      throw new Error(`座號__t80a__的 .catch() 分支不該把已經由座號__t80b__成功顯示出來的學生回覆區塊隱藏——實際 display 為「${result.replyDisplay}」`);
    if (result.openModalCalls.length !== 1)
      throw new Error(`openModal() 應該只被呼叫 1 次（來自座號__t80b__成功查詢），實際被呼叫 ${result.openModalCalls.length} 次——多出來的呼叫代表已放棄的舊查詢的 .catch() 分支仍然重新彈出了 Modal`);
  });

  // ════════════════════════════════════════
  // T-SEC-81／T-SEC-82  2026-09-07 新增：saveStudent()／batchImportPhotos() 雙擊
  // 重入防護（跟已修復的 saveJournal() 架構完全相同的問題，見檔頭 v44 changelog）
  // ════════════════════════════════════════
  // 兩者原本都是 showLoading() 要等到第一個 await 之後才呼叫，這段窗口完全沒有鎖。
  // 已比照 saveJournal() 的修法，把鎖（saveBtn.disabled／importBtn.disabled）搬到
  // 函式最前面、第一個 await 之前，外層 try/finally 統一保證解鎖恰好執行一次。
  // ════════════════════════════════════════

  await test('T-SEC-81 saveStudent() 快速連續呼叫兩次（模擬雙擊）時，鎖在第一個 await 之前就同步生效，第二次呼叫被防重入guard擋下、不會重複寫入', async () => {
    // 測試手法：暫時覆寫 getActiveRosterSemester()／updateSelectedTermSnapshot()／
    // syncActiveRootFromRoster()（皆為全域函式，避免真正碰 Firestore），並覆寫
    // closeModal()／loadStudentsTable()／loadExportStudents() 為 no-op（避免觸發
    // 不需要的畫面副作用，比照 T-SEC-77 覆寫 openModal() 的做法）。填入合法表單值
    // 後，同步呼叫兩次 saveStudent()（模擬雙擊，兩次呼叫之間不 await），驗證：
    // ①第一次呼叫後 saveBtn.disabled 立刻（同一個同步執行區塊內）變成 true——確認
    // 鎖真的在第一個 await 之前，不是函式中段；②updateSelectedTermSnapshot() 只被
    // 呼叫 1 次——第二次呼叫應該在進入任何 await 之前就被 guard 擋下，不會重複跑完
    // 整個讀取roster→組資料→寫入的流程；③兩次呼叫都結束後 saveBtn.disabled 恢復
    // false——確認外層 finally 正確解鎖，不會卡死在鎖住狀態。
    const result = await page.evaluate(async () => {
      if (typeof saveStudent !== 'function') return { skip: true };
      const btn = document.getElementById('save-student-btn');
      const fieldIds = ['add-seat', 'add-student-id', 'add-name', 'add-company', 'add-google-email'];
      if (!btn || fieldIds.some(id => !document.getElementById(id))) return { skip: true };
      if (typeof getActiveRosterSemester !== 'function' || typeof updateSelectedTermSnapshot !== 'function' ||
          typeof syncActiveRootFromRoster !== 'function' || typeof closeModal !== 'function') return { skip: true };

      const orig = {
        getActiveRosterSemester: window.getActiveRosterSemester,
        updateSelectedTermSnapshot: window.updateSelectedTermSnapshot,
        syncActiveRootFromRoster: window.syncActiveRootFromRoster,
        closeModal: window.closeModal,
        loadStudentsTable: window.loadStudentsTable,
        loadExportStudents: window.loadExportStudents,
      };
      const savedValues = {};
      fieldIds.forEach(id => { savedValues[id] = document.getElementById(id).value; });
      const savedDisabled = btn.disabled;

      try {
        document.getElementById('add-seat').value = '97';
        document.getElementById('add-student-id').value = 'T81';
        document.getElementById('add-name').value = '測試學生T81';
        document.getElementById('add-company').value = '測試公司T81';
        document.getElementById('add-google-email').value = '';

        let snapshotCallCount = 0;
        window.getActiveRosterSemester = () => new Promise(resolve => setTimeout(() => resolve('999-1'), 30));
        window.updateSelectedTermSnapshot = (mutator) => {
          snapshotCallCount++;
          return new Promise(resolve => setTimeout(() => resolve(mutator([])), 30));
        };
        window.syncActiveRootFromRoster = () => Promise.resolve();
        window.closeModal = () => {};
        window.loadStudentsTable = () => {};
        window.loadExportStudents = () => {};

        // 模擬雙擊：同步、幾乎同時呼叫兩次，兩次呼叫之間完全不 await
        const p1 = saveStudent();
        const disabledRightAfterFirstCall = btn.disabled;
        const p2 = saveStudent();
        await Promise.all([p1, p2]);

        return {
          skip: false,
          disabledRightAfterFirstCall,
          snapshotCallCount,
          disabledAfterBothSettle: btn.disabled,
        };
      } finally {
        window.getActiveRosterSemester = orig.getActiveRosterSemester;
        window.updateSelectedTermSnapshot = orig.updateSelectedTermSnapshot;
        window.syncActiveRootFromRoster = orig.syncActiveRootFromRoster;
        window.closeModal = orig.closeModal;
        window.loadStudentsTable = orig.loadStudentsTable;
        window.loadExportStudents = orig.loadExportStudents;
        fieldIds.forEach(id => { document.getElementById(id).value = savedValues[id]; });
        btn.disabled = savedDisabled;
      }
    });
    if (result.skip) return;
    if (!result.disabledRightAfterFirstCall)
      throw new Error('saveStudent() 呼叫後應立刻（第一個 await 之前）同步鎖住 save-student-btn，實際仍是 disabled=false——鎖可能被搬回函式中段，重演修復前的bug');
    if (result.snapshotCallCount !== 1)
      throw new Error(`updateSelectedTermSnapshot() 應該只被呼叫 1 次（第二次呼叫應被防重入guard擋下），實際被呼叫 ${result.snapshotCallCount} 次——代表雙擊會讓兩次呼叫都跑完整個寫入流程`);
    if (result.disabledAfterBothSettle !== false)
      throw new Error('兩次呼叫都結束後，save-student-btn.disabled 應該恢復為 false，實際仍是鎖住狀態——外層 finally 解鎖可能沒有正確執行');
  });

  await test('T-SEC-82 batchImportPhotos() 快速連續呼叫兩次（模擬雙擊）時，鎖在第一個 await 之前就同步生效，第二次呼叫被防重入guard擋下、不會重複上傳與寫入', async () => {
    // 測試手法：用 DataTransfer 模擬選取一個檔名為「97.jpg」的檔案（純數字檔名，
    // 對應座號97；刻意不用真實座號，避免跟正式名單混淆——反正 getRosterForSelectedTerm()
    // 已整個被覆寫成合成資料，跟真實名單無關）。暫時覆寫 getRosterForSelectedTerm()
    // （回傳含座號97的合成名單）、compressImageFile()／uploadToCloudinary()（避免真正
    // 壓縮/連線 Cloudinary）、firebase_funcs.updateDoc()／updateSelectedTermSnapshot()
    // （避免真正寫入 Firestore），並各自計數呼叫次數。同步呼叫兩次 batchImportPhotos()
    // （模擬雙擊），驗證：①鎖在第一個 await（await getRosterForSelectedTerm()）之前就
    // 同步生效；②Phase 1（compressImageFile／uploadToCloudinary）與 Phase 2
    // （updateDoc／updateSelectedTermSnapshot）皆只各執行 1 次，不是 2 次——不只驗證
    // 鎖本身生效，也直接驗證修法動機提到的兩個實際後果（「同一張圖被上傳到 Cloudinary
    // 兩次」／「students 文件跟 roster 快照可能短暫不一致」）確實被消除，不只是「程式碼
    // 長得對」；③兩次呼叫都結束後 batch-import-btn.disabled 恢復 false。
    const result = await page.evaluate(async () => {
      if (typeof batchImportPhotos !== 'function' || typeof getRosterForSelectedTerm !== 'function') return { skip: true };
      if (typeof compressImageFile !== 'function' || typeof uploadToCloudinary !== 'function') return { skip: true };
      if (typeof updateSelectedTermSnapshot !== 'function') return { skip: true };
      if (typeof firebase_funcs === 'undefined' || !firebase_funcs.updateDoc || typeof db === 'undefined') return { skip: true };
      if (typeof DataTransfer === 'undefined' || typeof File === 'undefined') return { skip: true };
      const btn = document.getElementById('batch-import-btn');
      const input = document.getElementById('batch-photo-input');
      const progressEl = document.getElementById('batch-photo-progress');
      const resultEl = document.getElementById('batch-photo-result');
      if (!btn || !input || !progressEl || !resultEl) return { skip: true };

      const orig = {
        getRosterForSelectedTerm: window.getRosterForSelectedTerm,
        compressImageFile: window.compressImageFile,
        uploadToCloudinary: window.uploadToCloudinary,
        updateSelectedTermSnapshot: window.updateSelectedTermSnapshot,
        updateDoc: firebase_funcs.updateDoc,
      };
      const savedDisabled = btn.disabled;
      const savedProgressClass = progressEl.className;
      const savedResultHtml = resultEl.innerHTML;
      const savedInputValue = input.value;

      try {
        const dt = new DataTransfer();
        dt.items.add(new File(['fake'], '97.jpg', { type: 'image/jpeg' }));
        input.files = dt.files;

        let compressCallCount = 0, uploadCallCount = 0, updateDocCallCount = 0, snapshotCallCount = 0;
        window.getRosterForSelectedTerm = () => new Promise(resolve => setTimeout(() => resolve([{ seatNo: '97', name: '測試學生T82' }]), 30));
        window.compressImageFile = () => { compressCallCount++; return Promise.resolve(new Blob(['fake'], { type: 'image/jpeg' })); };
        window.uploadToCloudinary = () => { uploadCallCount++; return Promise.resolve('https://res.cloudinary.com/fake/t82.jpg'); };
        firebase_funcs.updateDoc = () => { updateDocCallCount++; return Promise.resolve(); };
        window.updateSelectedTermSnapshot = (mutator) => {
          snapshotCallCount++;
          return new Promise(resolve => setTimeout(() => resolve(mutator([])), 30));
        };

        // 模擬雙擊：同步、幾乎同時呼叫兩次，兩次呼叫之間完全不 await
        const p1 = batchImportPhotos();
        const disabledRightAfterFirstCall = btn.disabled;
        const p2 = batchImportPhotos();
        await Promise.all([p1, p2]);

        return {
          skip: false,
          disabledRightAfterFirstCall,
          compressCallCount,
          uploadCallCount,
          updateDocCallCount,
          snapshotCallCount,
          disabledAfterBothSettle: btn.disabled,
        };
      } finally {
        window.getRosterForSelectedTerm = orig.getRosterForSelectedTerm;
        window.compressImageFile = orig.compressImageFile;
        window.uploadToCloudinary = orig.uploadToCloudinary;
        window.updateSelectedTermSnapshot = orig.updateSelectedTermSnapshot;
        firebase_funcs.updateDoc = orig.updateDoc;
        btn.disabled = savedDisabled;
        progressEl.className = savedProgressClass;
        resultEl.innerHTML = savedResultHtml;
        input.value = savedInputValue;
      }
    });
    if (result.skip) return;
    if (!result.disabledRightAfterFirstCall)
      throw new Error('batchImportPhotos() 呼叫後應立刻（第一個 await 之前）同步鎖住 batch-import-btn，實際仍是 disabled=false——鎖可能被搬回函式中段，重演修復前的bug');
    if (result.compressCallCount !== 1)
      throw new Error(`compressImageFile() 應該只被呼叫 1 次（第二次呼叫應被防重入guard擋下），實際被呼叫 ${result.compressCallCount} 次——代表同一張圖被雙擊重複壓縮`);
    if (result.uploadCallCount !== 1)
      throw new Error(`uploadToCloudinary() 應該只被呼叫 1 次，實際被呼叫 ${result.uploadCallCount} 次——代表同一張圖被上傳到 Cloudinary 兩次，浪費額度`);
    if (result.updateDocCallCount !== 1)
      throw new Error(`firebase_funcs.updateDoc() 應該只被呼叫 1 次，實際被呼叫 ${result.updateDocCallCount} 次`);
    if (result.snapshotCallCount !== 1)
      throw new Error(`updateSelectedTermSnapshot() 應該只被呼叫 1 次，實際被呼叫 ${result.snapshotCallCount} 次——代表 students 文件與 roster 快照可能各自被兩條交錯的路徑寫入，出現短暫不一致`);
    if (result.disabledAfterBothSettle !== false)
      throw new Error('兩次呼叫都結束後，batch-import-btn.disabled 應該恢復為 false，實際仍是鎖住狀態——外層 finally 解鎖可能沒有正確執行');
  });

  // ════════════════════════════════════════
  // T-SEC-84 ～ T-SEC-87　2026-11-17 新增：「薪資缺漏」納入「該月完全沒繳月記」的學生
  // ════════════════════════════════════════
  // 背景：老師端「統計總覽→薪資統計」的「薪資缺漏」清單（與 📋 複製到 LINE 的文字）原本只從
  // 「已存檔的月記」裡挑薪資空白的；整個月都沒繳月記的學生沒有月記文件，永遠不會出現在清單
  // 裡，也就複製不到。修法：新增共用純函式 computeNotSubmittedSalaryJournals()（名冊 ×
  // 截止日已過的月份 − 已存在月記），畫面（loadSalaryStats()）與 Excel「薪資異常提醒」
  // （exportAllStatsExcel()）共用同一份，renderSalaryAlerts() 併入並標「未繳月記」；同時修正
  // renderSalaryAlerts() 在 classAvg=0（範圍內沒有任何人填過薪資）時提早 return、把缺漏清單
  // 一起清空的問題——「全班都沒繳」正是最需要複製提醒的情境。
  // 這四條分別對應：共用判斷函式本身(84)／畫面渲染與複製文字(85)／Excel 匯出(86)／
  // 資料來源 loadSalaryStats()(87)，皆為真執行，不是只比對原始碼字串。

  await test('T-SEC-84 computeNotSubmittedSalaryJournals() 只列入「截止日已過、在名冊內、且沒有月記文件」的月份；尚在期限內／沒設截止日／已繳／別的學期一律不列入', async () => {
    const result = await page.evaluate(() => {
      // 共用函式本身就是這次修法的核心：不存在時明確失敗，不比照其他測試靜默 skip——否則
      // 「修法尚未 git push／部署」（陷阱35）或「函式被誤刪」都會變成一條看起來通過的測試
      if (typeof computeNotSubmittedSalaryJournals !== 'function') return { skip: false, missing: true };
      const roster = [
        { semester: '115-1', seatNo: '96', name: '甲', company: 'A公司' },
        { semester: '115-1', seatNo: '97', name: '乙', company: '' },
        { semester: '114-2', seatNo: '96', name: '舊甲', company: '舊公司' },
      ];
      const deadlines = [
        { semester: '115-1', month: 9, closeDate: '2026-09-30' },   // 已過
        { semester: '115-1', month: 10, closeDate: '2026-10-31' },  // 已過
        { semester: '115-1', month: 11, closeDate: '2026-11-30' },  // 尚未過（now=11/17）
        { semester: '115-1', month: 12 },                            // 沒設 closeDate
        { semester: '115-1', month: 1, closeDate: '2026-11-17' },   // 截止日當天（邊界）
        { semester: '114-2', month: 6, closeDate: '2026-06-30' },   // 別的學期，只對 114-2 名冊生效
      ];
      const submitted = new Set(['115-1-96-9']);                    // 甲已繳 9 月
      const keyOf = r => `${r.semester}-${r.seatNo}-${r.month}`;
      const now = new Date('2026-11-17T10:00:00+08:00');
      const list = computeNotSubmittedSalaryJournals(roster, deadlines, submitted, now);
      // 截止日當天 23:59（台灣時間）之前不算已過；隔天 00:00 之後才算
      const nextDay = computeNotSubmittedSalaryJournals(roster, deadlines, submitted, new Date('2026-11-18T00:00:00+08:00'));
      let emptyOk = true;
      try {
        emptyOk = computeNotSubmittedSalaryJournals(null, null, null, now).length === 0
          && computeNotSubmittedSalaryJournals([], deadlines, submitted, now).length === 0
          && computeNotSubmittedSalaryJournals(roster, [], submitted, now).length === 0;
      } catch (e) { emptyOk = false; }
      const yi = list.find(r => keyOf(r) === '115-1-97-10');
      return {
        skip: false,
        keys: list.map(keyOf).sort(),
        nextDayHasJan: nextDay.some(r => r.semester === '115-1' && r.month === 1),
        nowHasJan: list.some(r => r.semester === '115-1' && r.month === 1),
        allFlagged: list.every(r => r.notSubmitted === true && r.salary === null && typeof r.month === 'number'),
        yi: yi ? { name: yi.studentName, company: yi.company } : null,
        emptyOk,
      };
    });
    if (result.skip) return;
    if (result.missing)
      throw new Error('computeNotSubmittedSalaryJournals() 不存在——修法可能尚未 git push／部署完成（見陷阱35），或這個共用函式被誤刪');
    const expected = ['114-2-96-6', '115-1-96-10', '115-1-97-10', '115-1-97-9'].sort();
    if (JSON.stringify(result.keys) !== JSON.stringify(expected))
      throw new Error(`合成的未繳月記項目應為 ${JSON.stringify(expected)}（已繳的 96-9、尚未過期的 11 月、沒設截止日的 12 月、別學期名冊都不應出現），實際 ${JSON.stringify(result.keys)}`);
    if (result.nowHasJan)
      throw new Error('截止日是「今天」(2026-11-17) 的月份，在今天 10:00 不應被列入（截止日當天 23:59 前還來得及繳）');
    if (!result.nextDayHasJan)
      throw new Error('截止日是 2026-11-17 的月份，到 2026-11-18 00:00（台灣時間）之後應被列入');
    if (!result.allFlagged)
      throw new Error('每一筆合成項目都應帶 notSubmitted:true、salary:null、month 為數字');
    if (!result.yi || result.yi.name !== '乙' || result.yi.company !== '')
      throw new Error(`合成項目的姓名／公司應帶自名冊，實際 ${JSON.stringify(result.yi)}`);
    if (!result.emptyOk)
      throw new Error('名冊／截止日／已繳集合為 null 或空陣列時應安全回傳空陣列，不可拋例外');
  });

  await test('T-SEC-85 renderSalaryAlerts()／copySalaryMissingList()：沒繳月記的學生併入「薪資缺漏」並可複製；全班沒有任何薪資資料(classAvg=0)時缺漏清單也不再被清空', async () => {
    const result = await page.evaluate(async () => {
      if (typeof renderSalaryAlerts !== 'function' || typeof copySalaryMissingList !== 'function') return { skip: true };
      const container = document.getElementById('salary-alerts-container');
      if (!container) return { skip: true };
      const saved = {
        html: container.innerHTML,
        groups: window._salaryMissingGroups,
        photoGroups: window._salaryMissingPhotoGroups,
        writeText: navigator.clipboard.writeText,
      };
      let captured = null;
      // 攔截剪貼簿寫入（比照 T-SEC-40）：copySalaryMissingList() 是同步呼叫 writeText(text)
      navigator.clipboard.writeText = (text) => { captured = text; return Promise.resolve(); };
      const copyText = () => {
        captured = null;
        const sel = document.getElementById('salary-missing-copy-scope');
        if (sel) sel.value = 'all';
        copySalaryMissingList();
        return captured;
      };
      const ns = (seatNo, name, month) => ({ semester: '115-1', seatNo, month, studentName: name, company: 'A公司', salary: null, notSubmitted: true });
      try {
        // 情境 A：全班都沒繳（沒有任何已存檔月記 → classAvg=0）。先塞一份「殘留」的薪資單名單，
        // 確認不會再被留在畫面外（修正前 classAvg=0 提早 return 時漏重設 _salaryMissingPhotoGroups）
        window._salaryMissingPhotoGroups = [{ key: 'stale', semester: '115-1', month: 1, students: [{ sno: '99', name: '殘留' }] }];
        renderSalaryAlerts({ studentList: [], companyList: [], allActiveJournals: [], notSubmittedJournals: [ns('03', '丙', 9), ns('01', '甲', 9), ns('01', '甲', 10)], classAvg: 0, stuCompanyMap: {} });
        const htmlA = container.innerHTML;
        const groupsA = (window._salaryMissingGroups || []).map(g => ({ month: g.month, snos: g.students.map(s => s.sno), flags: g.students.map(s => !!s.notSubmitted) }));
        const photoLenA = (window._salaryMissingPhotoGroups || []).length;
        const textA = copyText();

        // 情境 B：混合——02 月記已交但薪資空白、03 整份月記沒繳
        renderSalaryAlerts({ studentList: [], companyList: [], allActiveJournals: [{ semester: '115-1', seatNo: '02', month: 9, studentName: '乙', company: 'B公司', salary: null, entries: [] }], notSubmittedJournals: [ns('03', '丙', 9)], classAvg: 0, stuCompanyMap: {} });
        const textB = copyText();

        // 情境 C：沒有任何未繳月記（舊行為）——文字應維持原本的說明句
        renderSalaryAlerts({ studentList: [], companyList: [], allActiveJournals: [{ semester: '115-1', seatNo: '02', month: 9, studentName: '乙', company: 'B公司', salary: null, entries: [] }], classAvg: 0, stuCompanyMap: {} });
        const textC = copyText();

        return { skip: false, htmlA, groupsA, photoLenA, textA, textB, textC };
      } finally {
        container.innerHTML = saved.html;
        window._salaryMissingGroups = saved.groups;
        window._salaryMissingPhotoGroups = saved.photoGroups;
        navigator.clipboard.writeText = saved.writeText;
      }
    });
    if (result.skip) return;
    if (!result.htmlA.includes('薪資缺漏／薪資單尚未上傳') || !result.htmlA.includes('copySalaryMissingList()'))
      throw new Error('classAvg=0（沒有任何薪資資料）時，「薪資缺漏」箱子與複製按鈕仍應顯示，實際被提早 return 清空了');
    if ((result.htmlA.match(/未繳月記/g) || []).length !== 3)
      throw new Error(`畫面應有 3 處「未繳月記」標籤，實際 ${(result.htmlA.match(/未繳月記/g) || []).length} 處`);
    if (JSON.stringify(result.groupsA.map(g => g.month)) !== JSON.stringify([10, 9]))
      throw new Error(`_salaryMissingGroups 應為 10 月、9 月兩組（新到舊），實際 ${JSON.stringify(result.groupsA)}`);
    if (JSON.stringify(result.groupsA[1].snos) !== JSON.stringify(['01', '03']) || !result.groupsA.every(g => g.flags.every(Boolean)))
      throw new Error(`9 月應依座號為 01、03 且皆標 notSubmitted，實際 ${JSON.stringify(result.groupsA)}`);
    if (result.photoLenA !== 0)
      throw new Error(`classAvg=0 時 _salaryMissingPhotoGroups 應被重設為空陣列，實際殘留 ${result.photoLenA} 組舊資料`);
    if (!result.textA || !result.textA.includes('01（未繳月記）') || !result.textA.includes('03（未繳月記）'))
      throw new Error(`複製文字應標註「01（未繳月記）」「03（未繳月記）」，實際：${result.textA}`);
    if (!result.textA.includes('標註「未繳月記」者') || !result.textA.includes('【115-1　10月】'))
      throw new Error(`複製文字缺少「未繳月記」說明句或月份標題，實際：${result.textA}`);
    if (!result.textB || !/^02$/m.test(result.textB) || result.textB.includes('02（未繳月記）') || !result.textB.includes('03（未繳月記）'))
      throw new Error(`混合情境：已交但薪資空白的 02 只列座號、不加註；未繳的 03 要加註，實際：${result.textB}`);
    if (!result.textC || !result.textC.includes('以下同學的月記尚未填寫薪資，請儘速補齊：') || result.textC.includes('未繳月記'))
      throw new Error(`沒有未繳月記時，複製文字應維持原本說明句且不含「未繳月記」，實際：${result.textC}`);
  });

  await test('T-SEC-86 exportAllStatsExcel() 的「薪資異常提醒」工作表，「薪資缺漏」也納入未繳月記，與畫面／LINE 複製口徑一致；畫面與 Excel 皆呼叫同一個共用函式、無各自私有的複本', async () => {
    const result = await page.evaluate(async () => {
      // XLSX 來自外部 CDN，載入不到屬環境問題才 skip；共用函式不存在則明確失敗（理由同 T-SEC-84）
      if (typeof exportAllStatsExcel !== 'function' || typeof loadSalaryStats !== 'function' || typeof XLSX === 'undefined') return { skip: true };
      if (typeof computeNotSubmittedSalaryJournals !== 'function') return { skip: false, missing: true };
      // 比照陷阱19：先濾掉整行註解再搜尋，避免命中函式內解釋性文字
      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const excelCode = codeOnly(exportAllStatsExcel.toString());
      const loadCode = codeOnly(loadSalaryStats.toString());
      const staticInfo = {
        excelUsesShared: /computeNotSubmittedSalaryJournals\s*\(/.test(excelCode),
        screenUsesShared: /computeNotSubmittedSalaryJournals\s*\(/.test(loadCode),
        // 「截止日當天 23:59（台灣時間）已過」的判斷只該存在共用函式裡，兩個呼叫端不得各自再寫一份
        excelPrivateCopy: /T23:59:59\+08:00/.test(excelCode),
        screenPrivateCopy: /T23:59:59\+08:00/.test(loadCode),
      };

      // 真執行：暫時覆寫 Firestore／名冊／日期範圍與 XLSX 輸出，不碰真實資料、不真的下載檔案。
      // 使用 109 學年度（2020）與 2099 的截止日，不論測試何時執行都分別是「已過」與「未過」。
      const orig = {
        collection: firebase_funcs.collection,
        collectionGroup: firebase_funcs.collectionGroup,
        getDocs: firebase_funcs.getDocs,
        loadStatsJournals: window.loadStatsJournals,
        getStatsDateRange: window.getStatsDateRange,
        loadRosterStudentsForSemesters: window.loadRosterStudentsForSemesters,
        appendSheet: XLSX.utils.book_append_sheet,
        writeFile: XLSX.writeFile,
      };
      const sheets = {};
      let writeCount = 0;
      const mkJournal = (seatNo, name, month, salary) => ({
        ref: { path: `users/u${seatNo}/journals/${seatNo}-109-1-${month}` },
        id: `${seatNo}-109-1-${month}`,
        data: () => ({ ownerUid: `u${seatNo}`, seatNo, semester: '109-1', month, salary, studentName: name, company: 'A公司', entries: [], submittedAt: '2020-09-20T10:00:00' }),
      });
      const mkDeadline = (month, closeDate) => ({ id: `109-1-${month}`, ref: { path: `deadlines/109-1-${month}` }, data: () => (closeDate ? { semester: '109-1', month, closeDate } : { semester: '109-1', month }) });
      try {
        firebase_funcs.collection = (db, name) => ({ __n: name });
        firebase_funcs.collectionGroup = (db, name) => ({ __n: name });
        firebase_funcs.getDocs = async (q) => {
          if (q && q.__n === 'journals') return { docs: [mkJournal('96', '甲', 9, 6000), mkJournal('97', '乙', 9, null)] };
          if (q && q.__n === 'deadlines') return { docs: [mkDeadline(9, '2020-09-30'), mkDeadline(10, '2020-10-31'), mkDeadline(11, '2099-11-30'), mkDeadline(12, null)] };
          return { docs: [] };
        };
        window.loadStatsJournals = () => firebase_funcs.getDocs(firebase_funcs.collectionGroup(db, 'journals'));
        window.getStatsDateRange = () => ({ start: '20200901', end: '20201130' });
        window.loadRosterStudentsForSemesters = async () => [
          { semester: '109-1', seatNo: '96', name: '甲', company: 'A公司' },
          { semester: '109-1', seatNo: '97', name: '乙', company: 'A公司' },
          { semester: '109-1', seatNo: '98', name: '丙', company: '' },
        ];
        XLSX.utils.book_append_sheet = (wb, ws, name) => { sheets[name] = ws; return orig.appendSheet.call(XLSX.utils, wb, ws, name); };
        XLSX.writeFile = () => { writeCount++; };
        await exportAllStatsExcel();
        const ws = sheets['薪資異常提醒'];
        const rows = ws ? XLSX.utils.sheet_to_json(ws) : null;
        return { skip: false, staticInfo, writeCount, rows: rows ? rows.filter(r => r['類型'] === '薪資缺漏').map(r => ({ seat: String(r['座號']), note: String(r['說明']) })) : null };
      } finally {
        firebase_funcs.collection = orig.collection;
        firebase_funcs.collectionGroup = orig.collectionGroup;
        firebase_funcs.getDocs = orig.getDocs;
        window.loadStatsJournals = orig.loadStatsJournals;
        window.getStatsDateRange = orig.getStatsDateRange;
        window.loadRosterStudentsForSemesters = orig.loadRosterStudentsForSemesters;
        XLSX.utils.book_append_sheet = orig.appendSheet;
        XLSX.writeFile = orig.writeFile;
      }
    });
    if (result.skip) return;
    if (result.missing)
      throw new Error('computeNotSubmittedSalaryJournals() 不存在——修法可能尚未 git push／部署完成（見陷阱35），或這個共用函式被誤刪');
    const si = result.staticInfo;
    if (!si.excelUsesShared || !si.screenUsesShared)
      throw new Error(`畫面（loadSalaryStats）與 Excel（exportAllStatsExcel）都應呼叫共用函式 computeNotSubmittedSalaryJournals()，實際 screen=${si.screenUsesShared} excel=${si.excelUsesShared}`);
    if (si.excelPrivateCopy || si.screenPrivateCopy)
      throw new Error('「截止日已過」的判斷（T23:59:59+08:00）只該寫在共用函式裡，loadSalaryStats()／exportAllStatsExcel() 不得各自再寫一份，否則兩邊日後會再次不同步');
    if (result.writeCount !== 1)
      throw new Error(`exportAllStatsExcel() 應走完並呼叫一次 XLSX.writeFile()，實際 ${result.writeCount} 次——函式可能中途拋出例外（被 toast 吞掉）`);
    if (!result.rows)
      throw new Error('找不到「薪資異常提醒」工作表');
    const has = (seat, text) => result.rows.some(r => r.seat === seat && r.note.includes(text));
    if (!has('97', '9月已交月記但薪資空白'))
      throw new Error(`既有行為不應消失：97 已交 9 月月記但薪資空白，實際 ${JSON.stringify(result.rows)}`);
    if (!has('98', '9月未繳月記'))
      throw new Error(`98 的 9 月沒繳月記（截止日 2020-09-30 已過），應列入 Excel 薪資缺漏，實際 ${JSON.stringify(result.rows)}`);
    if (!['96', '97', '98'].every(s => has(s, '10月未繳月記')))
      throw new Error(`96／97／98 的 10 月沒人繳（截止日已過），應全部列入，實際 ${JSON.stringify(result.rows)}`);
    if (result.rows.some(r => r.note.includes('11月') || r.note.includes('12月')))
      throw new Error(`11 月截止日在 2099 年（尚未過）、12 月沒設截止日，皆不應列入，實際 ${JSON.stringify(result.rows)}`);
    if (has('96', '9月') || has('97', '9月未繳'))
      throw new Error(`已繳 9 月月記的 96、97 不應被重複列為「9月未繳月記」，實際 ${JSON.stringify(result.rows)}`);
  });

  await test('T-SEC-87 loadSalaryStats() 資料來源：依名冊與已過期截止日合成未繳月記、套用日期範圍、不混入別學期名冊，且公司篩選清單納入這些學生的公司', async () => {
    const result = await page.evaluate(async () => {
      if (typeof loadSalaryStats !== 'function') return { skip: true };
      const orig = {
        collection: firebase_funcs.collection,
        collectionGroup: firebase_funcs.collectionGroup,
        getDocs: firebase_funcs.getDocs,
        loadStatsJournals: window.loadStatsJournals,
        getStatsDateRange: window.getStatsDateRange,
        populateCompanyFilter: window.populateCompanyFilter,
        renderSalaryStatsFromCache: window.renderSalaryStatsFromCache,
        cache: window.salary_stats_cache,
      };
      const mkStu = (sem, seatNo, name, company) => ({ id: `${sem}_${seatNo}`, ref: { path: `students/${sem}_${seatNo}` }, data: () => ({ seatNo, semester: sem, name, company }) });
      const mkJournal = (seatNo, month, salary) => ({ id: `${seatNo}-109-1-${month}`, ref: { path: `users/u${seatNo}/journals/${seatNo}-109-1-${month}` }, data: () => ({ ownerUid: `u${seatNo}`, seatNo, semester: '109-1', month, salary, entries: [] }) });
      const mkDeadline = (month, closeDate) => ({ id: `109-1-${month}`, ref: { path: `deadlines/109-1-${month}` }, data: () => (closeDate ? { semester: '109-1', month, closeDate } : { semester: '109-1', month }) });
      let range = { start: '', end: '' };
      let capturedCache = null;
      let capturedCompanies = null;
      const runOnce = async (r) => {
        range = r;
        capturedCache = null;
        capturedCompanies = null;
        await loadSalaryStats();
        return { cache: capturedCache, companies: capturedCompanies };
      };
      try {
        firebase_funcs.collection = (db, name) => ({ __n: name });
        firebase_funcs.collectionGroup = (db, name) => ({ __n: name });
        firebase_funcs.getDocs = async (q) => {
          if (q && q.__n === 'journals') return { docs: [mkJournal('96', 9, 6000), mkJournal('97', 9, null)] };
          if (q && q.__n === 'students') return { docs: [mkStu('109-1', '96', '甲', 'A公司'), mkStu('109-1', '97', '乙', ''), mkStu('109-1', '98', '丙', 'C公司'), mkStu('108-2', '96', '舊甲', '舊公司')] };
          if (q && q.__n === 'deadlines') return { docs: [mkDeadline(9, '2020-09-30'), mkDeadline(10, '2020-10-31'), mkDeadline(11, '2099-11-30'), mkDeadline(12, null)] };
          return { docs: [] };
        };
        window.loadStatsJournals = () => firebase_funcs.getDocs(firebase_funcs.collectionGroup(db, 'journals'));
        window.getStatsDateRange = () => range;
        window.populateCompanyFilter = (list) => { capturedCompanies = list; };
        window.renderSalaryStatsFromCache = (c) => { capturedCache = c; };
        const all = await runOnce({ start: '', end: '' });
        const sep = await runOnce({ start: '20200901', end: '20200930' });
        const keyOf = r => `${r.semester}-${r.seatNo}-${r.month}`;
        return {
          skip: false,
          allKeys: all.cache ? all.cache.notSubmittedJournals.map(keyOf).sort() : null,
          allActiveCount: all.cache ? all.cache.allActiveJournals.length : null,
          flagged: all.cache ? all.cache.notSubmittedJournals.every(r => r.notSubmitted === true && r.salary === null) : null,
          companies: all.companies,
          sepKeys: sep.cache ? sep.cache.notSubmittedJournals.map(keyOf).sort() : null,
        };
      } finally {
        firebase_funcs.collection = orig.collection;
        firebase_funcs.collectionGroup = orig.collectionGroup;
        firebase_funcs.getDocs = orig.getDocs;
        window.loadStatsJournals = orig.loadStatsJournals;
        window.getStatsDateRange = orig.getStatsDateRange;
        window.populateCompanyFilter = orig.populateCompanyFilter;
        window.renderSalaryStatsFromCache = orig.renderSalaryStatsFromCache;
        window.salary_stats_cache = orig.cache;
      }
    });
    if (result.skip) return;
    if (!result.allKeys)
      throw new Error('loadSalaryStats() 沒有把結果交給 renderSalaryStatsFromCache()，可能執行中拋出例外（被 toast 吞掉）');
    const expectedAll = ['109-1-97-10', '109-1-96-10', '109-1-98-10', '109-1-98-9'].sort();
    if (JSON.stringify(result.allKeys) !== JSON.stringify(expectedAll))
      throw new Error(`不限日期範圍時，未繳月記應為 ${JSON.stringify(expectedAll)}（96／97 已繳 9 月不重複列入；11 月未過期、12 月沒截止日、108-2 名冊皆不列入），實際 ${JSON.stringify(result.allKeys)}`);
    if (!result.flagged)
      throw new Error('合成項目應皆帶 notSubmitted:true、salary:null');
    if (result.allActiveCount !== 2)
      throw new Error(`allActiveJournals 應仍只含真實存檔的月記 2 筆，實際 ${result.allActiveCount} 筆（合成項目不應混進去，否則會被當成「已交月記」算進其他統計）`);
    if (JSON.stringify(result.sepKeys) !== JSON.stringify(['109-1-98-9']))
      throw new Error(`日期範圍只含 2020/9 時，未繳月記應只剩 98 的 9 月，實際 ${JSON.stringify(result.sepKeys)}`);
    const companies = result.companies || [];
    if (!companies.includes('C公司') || !companies.includes('未填寫'))
      throw new Error(`公司篩選清單應納入只有「未繳月記學生」才有的公司（C公司、名冊公司空白的「未填寫」），否則這些學生會被公司篩選整筆濾掉，實際 ${JSON.stringify(companies)}`);
  });

  await test('T-SEC-88 主頁未載入成功（_dashboardReady=false）時，未繳／逾期名單不會複製', async () => {
    const result = await page.evaluate(() => {
      const orig = {
        ready: window._dashboardReady,
        statLists: window._statLists,
        missing: window._missingWithCount,
        overdue: window._overdueGroups,
        writeText: navigator.clipboard.writeText.bind(navigator.clipboard),
        scope: document.getElementById('overdue-copy-scope')?.value,
      };
      const scopeSel = document.getElementById('overdue-copy-scope');
      let calls = 0;
      // 整段同步執行，背景的主頁載入無法插入覆寫合成資料
      const run = (ready, fn) => {
        calls = 0;
        window._dashboardReady = ready;
        fn();
        return calls;
      };
      try {
        navigator.clipboard.writeText = () => { calls++; return Promise.resolve(); };
        window._statLists = { missing: ['00 測試學生甲'] };
        window._missingWithCount = [{ label: '00 測試學生甲', labelNoName: '00', sno: '00', name: '測試學生甲', missCount: 1 }];
        window._overdueGroups = [{ month: 9, closeDate: '2020-09-30', required: 1, students: [{ sno: '00', annotation: '' }] }];
        if (scopeSel) scopeSel.value = 'all';
        return {
          missingBlocked: run(false, copyMissingList),
          overdueBlocked: run(false, copyOverdueList),
          missingReady: run(true, copyMissingList),
          overdueReady: run(true, copyOverdueList),
        };
      } finally {
        window._dashboardReady = orig.ready;
        window._statLists = orig.statLists;
        window._missingWithCount = orig.missing;
        window._overdueGroups = orig.overdue;
        navigator.clipboard.writeText = orig.writeText;
        if (scopeSel) scopeSel.value = orig.scope;
      }
    });
    if (result.missingBlocked !== 0 || result.overdueBlocked !== 0)
      throw new Error(`主頁未載入成功時不應寫入剪貼簿，實際 ${JSON.stringify(result)}`);
    if (result.missingReady !== 1 || result.overdueReady !== 1)
      throw new Error(`主頁載入成功時應各寫入 1 次，實際 ${JSON.stringify(result)}`);
  });

  // 以下 4 條的函式不存在時一律失敗而非 skip（避免「尚未部署」或「被誤刪」看起來像通過）
  const MISSING = '找不到這次修改新增的函式或常數（teacher.html 可能尚未 push／部署）';

  await test('T-SEC-89 精簡讀取在正式資料庫實際成功（主頁與統計欄位），且回傳不含薪資單欄位', async () => {
    const result = await page.evaluate(async () => {
      if (typeof fetchJournalsViaRest !== 'function' || typeof STATS_JOURNAL_FIELDS === 'undefined') return { missing: true };
      // 唯讀：直接呼叫快速讀取本身（不經會自動退回的外層），失敗就讓測試看得到
      const run = async (fields) => {
        const rows = userJournalData(await fetchJournalsViaRest(undefined, fields));
        return {
          count: rows.length,
          hasPhoto: rows.some(r => 'salaryPhotos' in r || 'salaryPhoto' in r),
          badMonth: rows.filter(r => typeof r.month !== 'number').length,
        };
      };
      return { dash: await run(DASHBOARD_JOURNAL_FIELDS), stats: await run(STATS_JOURNAL_FIELDS) };
    });
    if (result.missing) throw new Error(MISSING);
    for (const [name, r] of Object.entries(result)) {
      if (r.count === 0) throw new Error(`${name} 精簡讀取回傳 0 份月記`);
      if (r.hasPhoto) throw new Error(`${name} 精簡讀取仍帶回薪資單欄位`);
      if (r.badMonth) throw new Error(`${name} 有 ${r.badMonth} 份月記的 month 不是數字`);
    }
  });

  await test('T-SEC-90 主頁與統計函式讀取的月記欄位，都在精簡欄位清單內', async () => {
    const result = await page.evaluate(() => {
      if (typeof DASHBOARD_JOURNAL_FIELDS === 'undefined' || typeof STATS_JOURNAL_FIELDS === 'undefined') return { missing: true };
      const codeOnly = str => str.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
      const computed = ['notSubmitted', 'hasSalaryPhoto', 'salaryPhotos', 'salaryPhoto']; // 程式算出來或刻意不抓
      const lacking = (fns, fields) => [...new Set(fns.flatMap(fn =>
        [...codeOnly(fn.toString()).matchAll(/\b(?:j|data|journal)\??\.([A-Za-z_]\w*)/g)].map(m => m[1])))]
        .filter(f => !fields.includes(f) && !computed.includes(f));
      return {
        dash: lacking([loadTeacherDashboard], DASHBOARD_JOURNAL_FIELDS),
        stats: lacking([loadSubmitStats, loadLocationStats, loadSalaryStats, loadWorkTypeStats, exportAllStatsExcel,
          isJournalLate, statusSymbolForJournal, renderSalaryStatsFromCache, renderSalaryAlerts,
          computeSalaryMissingGroups, renderWorkTypeStats, renderFilteredCity, salaryPhotoKey], STATS_JOURNAL_FIELDS),
      };
    });
    if (result.missing) throw new Error(MISSING);
    if (result.dash.length) throw new Error(`DASHBOARD_JOURNAL_FIELDS 缺少：${result.dash.join('、')}`);
    if (result.stats.length) throw new Error(`STATS_JOURNAL_FIELDS 缺少：${result.stats.join('、')}`);
  });

  await test('T-SEC-91 薪資單名單改為按鈕檢查：未檢查時不列名單、複製不含薪資單；按下後只列沒附照片的學生', async () => {
    const result = await page.evaluate(async () => {
      if (typeof checkSalaryPhotos !== 'function') return { missing: true };
      const names = ['renderSalaryFocus', 'renderSalaryLineChart', 'renderSalaryBarChart', 'switchSalaryDetailTab', 'getSelectedCompanies'];
      const origFns = names.map(n => window[n]);
      const orig = { collectionGroup: firebase_funcs.collectionGroup, getDocs: firebase_funcs.getDocs, cache: window.salary_stats_cache, writeText: navigator.clipboard.writeText };
      const mk = (seatNo, studentName, salary) => ({ ownerUid: `u${seatNo}`, seatNo, semester: '109-1', month: 9, studentName, salary, company: 'A公司', entries: [] });
      const journals = [mk('96', '有附單甲', 30000), mk('97', '沒附單乙', 31000), mk('98', '沒填薪丙', null)];
      const toDoc = j => ({ ref: { path: `users/${j.ownerUid}/journals/${j.seatNo}-109-1-9` }, data: () => j });
      let copied = '';
      let reads = 0;
      const pane = () => document.querySelector('#salary-alerts-container .salary-missing-pane.purple').textContent;
      try {
        names.forEach(n => { window[n] = n === 'getSelectedCompanies' ? () => null : () => {}; });
        navigator.clipboard.writeText = text => { copied = text; return Promise.resolve(); };
        window.salary_stats_cache = { allActiveJournals: journals, salaryJournals: journals.slice(0, 2), stuCompanyMap: {}, stuInfoMap: {}, notSubmittedJournals: [], photosUnknown: true };
        renderSalaryStatsFromCache(window.salary_stats_cache);
        const before = { button: !!document.getElementById('check-salary-photos-btn'), pane: pane() };
        copySalaryMissingList();
        const copiedBefore = copied;
        firebase_funcs.collectionGroup = (d, n) => ({ __n: n });
        firebase_funcs.getDocs = async () => {
          reads++;
          return { docs: [toDoc({ ...journals[0], salaryPhotos: ['data:x'] }), toDoc({ ...journals[1], salaryPhotos: [] }), toDoc(journals[2])] };
        };
        await Promise.all([checkSalaryPhotos(), checkSalaryPhotos()]); // 連點兩下只下載一次
        const after = { button: !!document.getElementById('check-salary-photos-btn'), pane: pane() };
        copySalaryMissingList();
        return { reads, before, copiedBefore, after, copiedAfter: copied };
      } finally {
        names.forEach((n, i) => { window[n] = origFns[i]; });
        firebase_funcs.collectionGroup = orig.collectionGroup;
        firebase_funcs.getDocs = orig.getDocs;
        window.salary_stats_cache = orig.cache;
        navigator.clipboard.writeText = orig.writeText;
      }
    });
    if (result.missing) throw new Error(MISSING);
    const { before, after, copiedBefore, copiedAfter, reads } = result;
    if (!before.button || !before.pane.includes('尚未檢查') || before.pane.includes('沒附單乙'))
      throw new Error(`未檢查時應只顯示按鈕與「尚未檢查」，實際 ${JSON.stringify(before)}`);
    if (!copiedBefore.includes('薪資缺漏提醒') || copiedBefore.includes('薪資單提醒'))
      throw new Error(`未檢查時複製內容應只有薪資缺漏，實際：${copiedBefore}`);
    if (reads !== 1) throw new Error(`連點兩下應只下載一次，實際 ${reads} 次`);
    if (after.button || !after.pane.includes('沒附單乙') || after.pane.includes('有附單甲'))
      throw new Error(`檢查後名單應只有沒附照片的學生，實際 ${JSON.stringify(after)}`);
    const photoPart = copiedAfter.split('【薪資單提醒】')[1] || '';
    if (!photoPart.includes('\n97') || photoPart.includes('\n96'))
      throw new Error(`檢查後複製的薪資單名單應只有 97，實際：${copiedAfter}`);
  });

  await test('T-SEC-92 loadStatsJournals()：同時呼叫共用一次快速讀取；快速讀取失敗時退回一般讀取', async () => {
    const result = await page.evaluate(async () => {
      if (typeof loadStatsJournals !== 'function') return { missing: true };
      if (_statsJournalsInflight) await _statsJournalsInflight.catch(() => {});
      const orig = { rest: window.fetchJournalsViaRest, getDocs: firebase_funcs.getDocs };
      let restCalls = 0;
      try {
        window.fetchJournalsViaRest = async () => { restCalls++; await new Promise(r => setTimeout(r, 50)); return { docs: [] }; };
        const [a, b] = await Promise.all([loadStatsJournals(), loadStatsJournals()]);
        window.fetchJournalsViaRest = async () => { throw new Error('模擬快速讀取失敗'); };
        firebase_funcs.getDocs = async () => ({ docs: [], fromSdk: true });
        const c = await loadStatsJournals();
        return { restCalls, shared: a === b, lite: a.lite === true, fallbackFull: c.fromSdk === true && !c.lite };
      } finally {
        window.fetchJournalsViaRest = orig.rest;
        firebase_funcs.getDocs = orig.getDocs;
      }
    });
    if (result.missing) throw new Error(MISSING);
    if (result.restCalls !== 1 || !result.shared || !result.lite || !result.fallbackFull)
      throw new Error(`預期只讀一次、結果共用且標 lite、失敗時退回一般讀取，實際 ${JSON.stringify(result)}`);
  });

  await test('T-SEC-93 查詢後依讀取方式標記薪資單是否未檢查（精簡讀取＝未檢查，一般讀取＝已含薪資單）', async () => {
    const result = await page.evaluate(async () => {
      if (typeof loadStatsJournals !== 'function') return { missing: true };
      const names = ['loadStatsJournals', 'getStatsDateRange', 'populateCompanyFilter', 'renderSalaryStatsFromCache'];
      const origFns = names.map(n => window[n]);
      const orig = { getDocs: firebase_funcs.getDocs, cache: window.salary_stats_cache };
      try {
        window.getStatsDateRange = () => ({ start: '', end: '' });
        window.populateCompanyFilter = () => {};
        window.renderSalaryStatsFromCache = () => {};
        firebase_funcs.getDocs = async () => ({ docs: [] });
        const seen = [];
        for (const lite of [true, false]) {
          window.loadStatsJournals = async () => ({ docs: [], lite });
          window.salary_stats_cache = null;
          await loadSalaryStats();
          seen.push(window.salary_stats_cache?.photosUnknown);
        }
        return { seen };
      } finally {
        names.forEach((n, i) => { window[n] = origFns[i]; });
        firebase_funcs.getDocs = orig.getDocs;
        window.salary_stats_cache = orig.cache;
      }
    });
    if (result.missing) throw new Error(MISSING);
    if (result.seen[0] !== true || result.seen[1] !== false)
      throw new Error(`photosUnknown 預期 [true,false]，實際 ${JSON.stringify(result.seen)}`);
  });

  await test('T-SEC-94 刪除月記後即使重新讀取失敗，畫面、搜尋資料與快取都不再出現已刪月記', async () => {
    // 會呼叫真正的刪除函式：寫入一律換成假函式，資料只用不存在的學期 999-1／998-1
    const result = await page.evaluate(async () => {
      if (typeof removeDeletedJournals !== 'function') return { missing: true };
      const mk = (id, semester) => ({ seatNo: `__t94${id}__`, semester, month: 9, ownerUid: `__t94uid${id}__`,
        ownerEmail: `t94${id}@example.invalid`, studentName: `測試${id}` });
      const a = mk('a', '999-1'), b = mk('b', '999-1'), c = mk('c', '998-1');
      const fnNames = ['fetchJournalsFromServer', 'toast', 'prompt', 'getSelectedStudentSemester', 'getActiveRosterSemester',
        'getRosterForSelectedTerm', 'updateSelectedTermSnapshot', 'syncActiveRootFromRoster', 'updateStudentTermStatus',
        'loadStudentsTable', 'loadDeadlinesTable', 'loadExportStudents'];
      const ioNames = ['getDocs', 'setDoc', 'updateDoc', 'deleteDoc'];
      const htmlIds = ['t-journals-list', 't-cache-indicator', 'company-checkbox-list'];
      const inputIds = ['t-journals-search', 't-journals-date-start', 't-journals-date-end'];
      const el = id => document.getElementById(id);
      const origFns = fnNames.map(n => window[n]);
      const origIo = ioNames.map(n => firebase_funcs[n]);
      const origData = [window._allTeacherJournals, window._teacherJournalsCache];
      const origStore = localStorage.getItem(JOURNAL_CACHE_KEY);
      const origHtml = htmlIds.map(id => el(id)?.innerHTML);
      const origValues = inputIds.map(id => el(id).value);
      const ids = list => list.map(j => j.seatNo).sort().join(',');
      const bad = [];
      let answer = '';
      try {
        const noop = async () => {};
        fnNames.forEach(n => { window[n] = noop; });
        window.fetchJournalsFromServer = async () => { throw new Error('模擬重新讀取失敗'); };
        window.prompt = () => answer;
        window.getSelectedStudentSemester = () => '999-1';
        window.getActiveRosterSemester = async () => null;
        window.getRosterForSelectedTerm = async () => [{ seatNo: a.seatNo, email: a.ownerEmail }];
        window.updateSelectedTermSnapshot = async () => [];
        const fakeWrite = async () => {};
        Object.assign(firebase_funcs, { getDocs: async () => ({ docs: [] }), setDoc: fakeWrite, updateDoc: fakeWrite, deleteDoc: fakeWrite });
        // 假函式沒有生效就不可往下呼叫刪除
        if (getSelectedStudentSemester() !== '999-1' || firebase_funcs.deleteDoc !== fakeWrite) return { unsafe: true };
        inputIds.forEach(id => { el(id).value = ''; });
        const cases = [
          ['單筆', [b, c], () => executeDeleteJournal(a.seatNo, a.semester, a.month, true)],
          ['批次', [c], () => executeTeacherBatchDelete([a, b])],
          ['整學期', [c], () => { answer = 'DELETE 999-1'; return deleteSelectedSemesterData(); }],
          ['刪除學生', [b, c], () => { answer = a.studentName; return deleteStudent(a.seatNo, a.studentName); }],
        ];
        for (const [label, survivors, run] of cases) {
          localStorage.setItem(JOURNAL_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: [a, b, c] }));
          window._allTeacherJournals = [a, b, c];
          renderJournalListUI([a, b, c]);
          await run();
          await new Promise(r => setTimeout(r, 50));
          const want = ids(survivors);
          const screen = ids([...document.querySelectorAll('#t-journals-list .t-journal-select-cb')].map(cb => ({ seatNo: cb.dataset.seat })));
          const search = ids(window._allTeacherJournals || []);
          const raw = localStorage.getItem(JOURNAL_CACHE_KEY);
          const cache = raw ? ids(JSON.parse(raw).data) : null;
          if (screen !== want || search !== want || (cache !== null && cache !== want)) bad.push(label);
        }
        return { bad };
      } finally {
        fnNames.forEach((n, i) => { window[n] = origFns[i]; });
        ioNames.forEach((n, i) => { firebase_funcs[n] = origIo[i]; });
        [window._allTeacherJournals, window._teacherJournalsCache] = origData;
        if (origStore === null) localStorage.removeItem(JOURNAL_CACHE_KEY);
        else localStorage.setItem(JOURNAL_CACHE_KEY, origStore);
        htmlIds.forEach((id, i) => { if (el(id)) el(id).innerHTML = origHtml[i]; });
        inputIds.forEach((id, i) => { el(id).value = origValues[i]; });
      }
    });
    if (result.missing) throw new Error(MISSING);
    if (result.unsafe) throw new Error('假函式未生效，測試中止（沒有呼叫任何刪除函式）');
    if (result.bad.length) throw new Error(`刪除後仍有舊資料或誤刪：${result.bad.join('、')}`);
  });

  return results;
}

module.exports = { runTeacherTests };
