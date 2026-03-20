import { useState, useEffect, useMemo } from "react";

// 環境變數設定
const GAS_URL = import.meta.env.VITE_GOOGLE_APP_SCRIPT_URL;
const PASS_THRESHOLD = Number(import.meta.env.VITE_PASS_THRESHOLD || 3);
const QUESTION_COUNT = Number(import.meta.env.VITE_QUESTION_COUNT || 5);

type Question = {
  id: string | number;
  text: string;
  options: { A: string; B: string; C: string; D: string };
};

type OptionKey = 'A' | 'B' | 'C' | 'D';

export default function App() {
  const [userId, setUserId] = useState<string>("");
  const [step, setStep] = useState<"ID" | "LOADING" | "PLAYING" | "SUBMITTING" | "RESULT">("ID");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answers, setAnswers] = useState<{ id: string | number; ans: OptionKey }[]>([]);
  const [score, setScore] = useState<number | null>(null);
  const [passed, setPassed] = useState<boolean>(false);
  
  // 預先載入 100 隻 DiceBear Pixel Art
  const bossAvatars = useMemo(() => {
    return Array.from({ length: 100 }, (_, i) => `https://api.dicebear.com/8.x/pixel-art/svg?seed=BossLevel${i}`);
  }, []);

  const startGame = async () => {
    if (!userId.trim()) return alert("PLEASE ENTER PLAYER ID!");
    setStep("LOADING");

    try {
      // 撈取隨機 N 題，並強制避開 CORS Preflight 問題 (如果遇到跨域可以改用其他方式 proxy)
      const res = await fetch(`${GAS_URL}?type=questions&count=${QUESTION_COUNT}`);
      const data: Question[] = await res.json();
      if (!data || data.length === 0) throw new Error("無題目資料");
      setQuestions(data);
      setCurrentQIndex(0);
      setAnswers([]);
      setStep("PLAYING");
    } catch (err) {
      console.error(err);
      alert("載入題目失敗！請確認連線或 GAS 設定。");
      setStep("ID");
    }
  };

  const handleAnswer = (option: OptionKey) => {
    const currentQ = questions[currentQIndex];
    const newAnswers = [...answers, { id: currentQ.id, ans: option }];
    setAnswers(newAnswers);

    if (currentQIndex < questions.length - 1) {
      setCurrentQIndex(prev => prev + 1);
    } else {
      submitAnswers(newAnswers);
    }
  };

  const submitAnswers = async (finalAnswers: { id: string | number; ans: string }[]) => {
    setStep("SUBMITTING");
    try {
      const res = await fetch(GAS_URL, {
        method: "POST",
        // Avoid PREFLIGHT CORS for GAS by using text/plain or navigating form (this simple fetch usually works via redirects in GAS)
        body: JSON.stringify({
          userId,
          answers: finalAnswers,
          threshold: PASS_THRESHOLD
        }),
      });
      const data = await res.json();
      
      if (data.success) {
        setScore(data.score);
        setPassed(data.passed);
        setStep("RESULT");
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      console.error(err);
      alert("送出答案失敗，無法結算分數。");
      setStep("ID");
    }
  };

  const resetGame = () => {
    setUserId("");
    setStep("ID");
    setScore(null);
    setAnswers([]);
  };

  return (
    <div className="game-container">
      <div className="arcade-screen">
        {step === "ID" && (
          <div className="screen-content blink-cursor">
            <h1 className="title neon-text">PIXEL QUIZ QUEST</h1>
            <p style={{ margin: "20px 0" }}>INSERT COIN / ENTER ID</p>
            <input 
              type="text" 
              className="pixel-input"
              value={userId} 
              onChange={e => setUserId(e.target.value.toUpperCase())}
              placeholder="PLAYER_1"
              maxLength={10}
            />
            <button className="pixel-btn primary" onClick={startGame}>START 👉</button>
          </div>
        )}

        {step === "LOADING" && (
          <div className="screen-content">
            <h2 className="loading-text">LOADING AREA DATA...</h2>
            <div className="progress-bar"><div className="fill"></div></div>
          </div>
        )}
        
        {step === "SUBMITTING" && (
          <div className="screen-content">
            <h2 className="loading-text">CALCULATING SCORE...</h2>
            <p>SENDING TO HEADQUARTERS</p>
          </div>
        )}

        {step === "PLAYING" && questions.length > 0 && (
          <div className="screen-content play-area">
            <div className="top-bar">
              <span>HP: {Array(QUESTION_COUNT - currentQIndex).fill('❤️').join('')}</span>
              <span>STAGE {currentQIndex + 1}/{QUESTION_COUNT}</span>
            </div>
            
            <div className="boss-area">
              <img src={bossAvatars[currentQIndex % 100]} alt="Boss" className="boss-avatar sprite-bounce" />
            </div>

            <div className="dialogue-box">
              <p className="typewriter">{questions[currentQIndex].text}</p>
            </div>

            <div className="options-grid">
              {(Object.keys(questions[currentQIndex].options) as OptionKey[]).map(key => (
                <button 
                  key={key} 
                  className="pixel-btn option-btn" 
                  onClick={() => handleAnswer(key)}
                >
                  <span className="key-hint">[{key}]</span> {questions[currentQIndex].options[key]}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === "RESULT" && (
          <div className="screen-content">
            <h1 className={passed ? "title text-win" : "title text-lose"}>
              {passed ? "STAGE CLEARED" : "GAME OVER"}
            </h1>
            <div className="result-stats">
              <p>PLAYER: {userId}</p>
              <p>SCORE: {score} / {questions.length}</p>
              <p>STATUS: {passed ? "ACCEPTED" : "FAILED"}</p>
            </div>
            <button className="pixel-btn" style={{ marginTop: '30px' }} onClick={resetGame}>PLAY AGAIN 🔄</button>
          </div>
        )}
      </div>
    </div>
  );
}
