//ニュース記事を並べる位置を取得してcontainerという変数に保存する
const container = document.getElementById("list-container");

//news-date.jsからニュース記事をそれぞれ取り出し、その配置の仕方をarticleHTMLに保存する
getOrderedNewsData().forEach((news) => {
  const articleHTML=`
    <article class="list_page" data-article-id="${news.id}">
      <a class=list_link href="detail.html?id=${news.id}&condition=list">
          <p class="${news.imageClass}">
            <img class=list_image src="${news.image}" alt="">
          </p>

          <h2 class="title">
            ${news.title}
          </h2>
          <div class=list_date>
            ${news.date}
          </div>
      </a>
    </article>
    `
  //containerから位置を参照し、その位置の既存の内容のすぐ後ろにarticleHTML(記事の要素の並べ方)を挿入する
  container.insertAdjacentHTML(
    "beforeend",
    articleHTML
  );
});

const timers=new Map();

const visibleStartTimes = new Map();

function endArticleExposure(articleId){
  const timeId=timers.get(articleId);

  clearTimeout(timeId);

  timers.delete(articleId);

  if (visibleStartTimes.has(articleId)) {

    const startTime =
      visibleStartTimes.get(articleId);

    const duration =
      Date.now() - startTime;

    addLog(
      "article_exposure",
      articleId,
      {
        durationMs: duration
      }
    );

    visibleStartTimes.delete(articleId);
  }
}

function endAllArticleExposure(){
  visibleStartTimes.forEach(
    (startTime,articleId)=>{
      endArticleExposure(articleId);
    }
  );
}

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      const articleId =
          entry.target.dataset.articleId;
      if (
        !document.hidden &&
        sessionStorage.getItem("experimentStage") === "browsing" &&
        entry.intersectionRatio >= 0.5)
      {        
        if (!visibleStartTimes.has(articleId)){
          const timeId = setTimeout(() => {
          if (
            !document.hidden &&
            visibleStartTimes.has(articleId)
          ) {
            addLog("article_visible", articleId);
          }

          timers.delete(articleId);
        }, 1000);

        visibleStartTimes.set(
          articleId,
          Date.now()
        );

        timers.set(articleId,timeId);

        console.log(
          "50%以上表示：",
          articleId
        );
        }
      }

      else{
        endArticleExposure(articleId);
      }
      
    });
  },
  {
    threshold: 0.5
  }
);

const articlePages =
  document.querySelectorAll(".list_page");

function startArticleObserver() {
  articlePages.forEach((page) => {
    observer.observe(page);
  });
}

const centerStartTimes = new Map();

function endCenterExposure(articleId) {

    if (centerStartTimes.has(articleId)) {

        const startTime =
            centerStartTimes.get(articleId);

        const duration =
            Date.now() - startTime;

        addLog(
          "headline_center_exposure",
          articleId,
          {
            durationMs: duration,
          }
        )

        console.log(
            articleId,
            "中央滞在時間：",
            duration,
        );

        centerStartTimes.delete(articleId);
    }
}

function endAllCenterExposure(){
  centerStartTimes.forEach(
    (startTime,articleId)=>{
      endCenterExposure(articleId);
    }
  );
}

function checkHeadlineCenter() {
  if (
    document.hidden ||
    sessionStorage.getItem("experimentStage") !== "browsing"
  ) {
    return;
  }

  const headlines = document.querySelectorAll(".title");

  headlines.forEach((headline)=>{

    const article = headline.closest(".list_page");

    const articleId = article.dataset.articleId;

    const rect = headline.getBoundingClientRect();

    const headlineCenter = rect.top+rect.height/2;

    const screenHeight = window.innerHeight;

    const centerTop = screenHeight*0.3;

    const centerBottom = screenHeight*0.7;

    if (headlineCenter>=centerTop&&headlineCenter<=centerBottom){     

      // console.log("中央にある");

      if (!centerStartTimes.has(articleId)){

        centerStartTimes.set(articleId,Date.now());

        console.log(articleId,"中央に入った");
      }
    }
    else{
      endCenterExposure(articleId);
    }
  });
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    endAllArticleExposure();
    endAllCenterExposure();

    observer.disconnect();

    pauseBrowsingTimer();
  } else if (
    sessionStorage.getItem("experimentStage") === "browsing"
  ) {
    resumeBrowsingTimer();

    observer.disconnect();
    startArticleObserver();
    checkHeadlineCenter();
  }
});


//HTMLの中の記事がクリックされたときの記事を把握するため、aタグのclassをすべて探してそれぞれをlinkという変数に一時的に保存する
//そのlinkを参照し、そのlinkに対してクリックされた時にidを取得するためにaタグの一個前のsectionタグをclassを読み込み、pageに保存
//そのsectionタグのdata-article-idをarticleIdに保存する
//ページを移動しても保存されるようにarticleIdをlistCurrentArticleに保存する
const links=document.querySelectorAll(".list_link")
  links.forEach((link) => {
    link.addEventListener("click", () => {
      endAllArticleExposure();
      endAllCenterExposure();

      const page =
      link.closest(".list_page");

      const articleId =
      page.dataset.articleId;

      addLog(
        "detail_open",
        articleId
      );
    });
  });

window.addEventListener(
  "scroll",
  () => {
    sessionStorage.setItem(
      "listScrollPosition",
      window.scrollY
    );
  }
);

//restoreListPositionという関数を作り、中で先ほど保存したlistCurrentArticleを取り出し、savedListPositionに代入する
function restoreListPosition(){

  const savedScrollPosition =
    sessionStorage.getItem(
      "listScrollPosition"
    );
  
  //ブラウザが次に画面を描画する前にウィンドウをtopをtargetPageのtopに合わせて、即座に移動させる
  requestAnimationFrame(() => {
    if (savedScrollPosition!==null) {
      window.scrollTo({
        top: Number(savedScrollPosition),
        behavior: "auto"
      });
    }
    else{
      window.scrollTo({
        top: 0,
        behavior: "auto"
      });
    }

    requestAnimationFrame(() => {
      if (sessionStorage.getItem("browsingStartTime") === null) {
        sessionStorage.setItem("browsingStartTime", Date.now());
        addLog("device_info", null, getDeviceInfo());
      }

      if (!document.hidden) {
        resumeBrowsingTimer();
        startArticleObserver();
        checkHeadlineCenter();
      }

      window.addEventListener("scroll", checkHeadlineCenter);
      
      endButton.disabled = false;
    });
  });
}

const endButton = document.querySelector(".end_button");

endButton.disabled = true;

// ニュース閲覧中の場合だけ初期化する
if (sessionStorage.getItem("experimentStage") === "browsing") {
    restoreListPosition();
}

endButton.addEventListener(
  "click",
  ()=>{
    const phase = sessionStorage.getItem("phase");

    const message = phase === "1"
        ? "1回目のニュース閲覧を終了し、次の閲覧条件に進みますか？\n終了後は現在のニュース画面に戻れません。"
        : "2回目のニュース閲覧を終了し、次の課題に進みますか？\n終了後はニュース画面に戻れません。";

    const confirmed = window.confirm(message);

        if (!confirmed) {
            return;
        }

    endButton.disabled = true;

    endAllArticleExposure();
    endAllCenterExposure();

    addLog("browsing_end", null, {
        browsingTime: getBrowsingTime(),

        browsingStartTime: Number(
            sessionStorage.getItem("browsingStartTime")
        ),

        rawBrowsingTime: Date.now() - Number(
            sessionStorage.getItem("browsingStartTime")
        ),

        hiddenTotal: Number(
            sessionStorage.getItem("browsingHiddenTotal") || 0
        ),

        hiddenStart: sessionStorage.getItem("browsingHiddenStart")
    });

    if (sessionStorage.getItem("phase") === "1") {
        startSecondBrowsing();
    } else {
        goToNextStage("cognition", "cognition.html");
    }
  }
);

window.addEventListener("pagehide", () => {
  endAllArticleExposure();
  endAllCenterExposure();

  observer.disconnect();
});

window.addEventListener("pageshow", (event) => {
  checkExperimentStage("browsing");

  if (
    event.persisted &&
    sessionStorage.getItem("experimentStage") === "browsing" &&
    !document.hidden
  ) {
    resumeBrowsingTimer();

    observer.disconnect();
    startArticleObserver();
    checkHeadlineCenter();
  }
});
