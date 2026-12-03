
/* ========================================
   AUREUM PLATFORM
   Service Navigation
======================================== */


const SERVICES = {
    seungwoo: "https://lmart302-web.github.io/seungwoo-record/",
    daily: "https://lmart302-web.github.io/min-behappy/",
    symptom: "https://lmart302-web.github.io/epilepsy-record/",
    maum: "https://lmart302-web.github.io/maum-gyeol/",
    housing: "https://lmart302-web.github.io/aureum-board/"
};


document.querySelectorAll("[data-service]").forEach(card => {

    const serviceName = card.dataset.service;
    const serviceUrl = SERVICES[serviceName];

    if (serviceUrl) {
        card.href = serviceUrl;
        card.target = "_blank";
        card.rel = "noopener noreferrer";

        card.querySelector(".card-status").textContent = "서비스 바로가기";
    } else {
        card.addEventListener("click", event => {
            event.preventDefault();
            alert("아직 연결 주소가 등록되지 않은 서비스입니다.");
        });
    }

});
