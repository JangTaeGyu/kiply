'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';

export default function PrivacyPage() {
  return (
    <div className="flex-1">
      <div className="max-w-2xl mx-auto px-4 py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-10"
        >
          <h1 className="text-3xl text-ink mb-2">개인정보처리방침</h1>
          <p className="text-ink-soft">최종 수정일: 2026년 12월 11일</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="sticker p-6 space-y-6"
        >
          <section>
            <h2 className="text-xl text-primary-deep mb-3">1. 개인정보 수집 항목</h2>
            <p className="text-ink-soft leading-relaxed">
              Kiply는 서비스 제공을 위해 최소한의 개인정보만을 수집합니다.
            </p>
            <ul className="mt-3 space-y-2 text-ink-soft">
              <li className="flex items-start gap-2">
                <span className="text-primary-deep mt-1">•</span>
                <span><strong>필수 항목:</strong> 프로필 닉네임, 아바타 선택 (이 기기에만 저장)</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary-deep mt-1">•</span>
                <span><strong>자동 수집:</strong> 게임 점수, 플레이 기록 (이 기기에만 저장)</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary-deep mt-1">•</span>
                <span>
                  <strong>자동 전송:</strong> 방문한 페이지 주소, 기기·브라우저 정보,
                  대략적인 위치 등 익명 이용 통계 (Vercel Web Analytics로 전송, 4번 항목 참고)
                </span>
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl text-primary-deep mb-3">2. 개인정보 수집 목적</h2>
            <ul className="space-y-2 text-ink-soft">
              <li className="flex items-start gap-2">
                <span className="text-primary-deep mt-1">•</span>
                <span>서비스 제공 및 게임 진행 상황 저장</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary-deep mt-1">•</span>
                <span>리더보드 및 학습 리포트 제공</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary-deep mt-1">•</span>
                <span>서비스 개선을 위한 통계 분석 (Vercel Web Analytics를 이용한 익명 이용 통계)</span>
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl text-primary-deep mb-3">3. 개인정보 보관 및 파기</h2>
            <p className="text-ink-soft leading-relaxed">
              프로필(닉네임·아바타), 게임 점수와 플레이 기록, 설정은 이 기기의
              브라우저 로컬 저장소에만 저장되며, Kiply 운영자나 외부 서버로
              전송되지 않습니다. 브라우저 데이터를 삭제하면 이 정보는 영구적으로
              삭제됩니다.
            </p>
            <p className="mt-3 text-ink-soft leading-relaxed">
              이와 별도로, 서비스 개선을 위해 페이지 방문 기록 등 익명 이용 통계가
              Vercel Web Analytics(Vercel Inc., 미국)로 전송됩니다. 이름이나 프로필
              닉네임, 아바타, 게임 점수와 플레이 기록 등 아이가 입력하거나 게임에서
              만들어진 정보는 Vercel로 전송되지 않습니다. 이미 전송된 이용 통계는
              브라우저 데이터를 삭제해도 함께 지워지지 않으며, 4번 항목의 보유·이용
              기간에 따라 처리됩니다.
            </p>
          </section>

          <section>
            <h2 className="text-xl text-primary-deep mb-3">4. 개인정보 처리 위탁 및 국외 이전</h2>
            <p className="text-ink-soft leading-relaxed">
              Kiply는 서비스 이용 통계 분석 업무를 아래와 같이 위탁하고 있으며, 이
              과정에서 정보가 국외로 이전됩니다.
            </p>
            <ul className="mt-3 space-y-2 text-ink-soft">
              <li className="flex items-start gap-2">
                <span className="text-primary-deep mt-1">•</span>
                <span>
                  <strong>이전받는 자:</strong> Vercel Inc. (Vercel Web Analytics) ·
                  개인정보 문의: privacy@vercel.com
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary-deep mt-1">•</span>
                <span>
                  <strong>이전되는 국가:</strong> 미국 (Vercel은 미국 외에 자사가
                  서비스를 운영하는 다른 국가에서도 정보를 처리할 수 있다고 밝히고
                  있습니다)
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary-deep mt-1">•</span>
                <span>
                  <strong>이전 일시 및 방법:</strong> Kiply 페이지를 열거나 다른
                  페이지로 이동할 때마다 인터넷(네트워크)을 통해 전송
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary-deep mt-1">•</span>
                <span>
                  <strong>이전 항목:</strong> 방문한 페이지 주소, 이전 페이지 주소(다른
                  사이트의 링크로 들어온 경우), 방문 일시, 기기 종류(모바일·태블릿·PC),
                  운영체제·브라우저 종류와 버전, 대략적인 위치(국가·지역·도시), 분석
                  스크립트 버전, 접속 IP 주소(대략적인 위치 추정에 사용)
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary-deep mt-1">•</span>
                <span>
                  <strong>이용 목적:</strong> 방문자 수, 많이 본 페이지, 접속 기기·지역
                  등 이용 통계를 분석하여 서비스를 개선하기 위함
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary-deep mt-1">•</span>
                <span>
                  <strong>보유·이용 기간:</strong> Vercel의 정책에 따릅니다. Vercel은
                  요금제에 따라 통계를 조회할 수 있는 기간을 정하고 있으나, 그보다
                  오래 보관할 수 있다고 밝히고 있으며 최대 보관 기간은 공개하지 않고
                  있습니다.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary-deep mt-1">•</span>
                <span>
                  <strong>거부 방법:</strong> 광고·추적 차단 기능이 있는 브라우저나
                  확장 프로그램으로 Vercel 분석 스크립트를 차단하면 이용 통계가
                  전송되지 않습니다.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary-deep mt-1">•</span>
                <span>
                  <strong>거부 시 불이익:</strong> 없습니다. 분석 스크립트를 차단해도
                  모든 게임과 기능을 그대로 이용하실 수 있습니다.
                </span>
              </li>
            </ul>
            <p className="mt-3 text-ink-soft leading-relaxed">
              Vercel은 이용 통계를 수집할 때 쿠키를 사용하지 않고, 접속 요청 정보로
              만든 값(해시)으로 방문자를 구분합니다. 이 값은 하루가 지나면
              초기화되어 다른 날짜나 다른 웹사이트의 방문과 연결되지 않으며, 기록된
              통계는 특정 개인이나 IP 주소와 연결되지 않는 익명 데이터라고 Vercel은
              밝히고 있습니다. 다만 인터넷 통신의 특성상 접속할 때 IP 주소가 Vercel
              서버에 전달되며, Vercel은 이를 이용해 대략적인 위치(국가·도시)를
              추정합니다.
            </p>
            <p className="mt-3 text-ink-soft leading-relaxed">
              자세한 내용은{' '}
              <a
                href="https://vercel.com/docs/analytics/privacy-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary-deep underline"
              >
                Vercel Web Analytics 개인정보 안내
              </a>
              와{' '}
              <a
                href="https://vercel.com/legal/privacy-notice"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary-deep underline"
              >
                Vercel 개인정보처리방침
              </a>
              (영문)에서 확인하실 수 있습니다.
            </p>
          </section>

          <section>
            <h2 className="text-xl text-primary-deep mb-3">5. 아동의 개인정보 보호</h2>
            <p className="text-ink-soft leading-relaxed">
              Kiply는 아동을 대상으로 하는 서비스로서, 아동의 개인정보 보호에
              특별히 주의를 기울입니다. 부모님께서는 자녀의 개인정보 관리에
              대해 언제든지 문의하실 수 있습니다.
            </p>
          </section>

          <section>
            <h2 className="text-xl text-primary-deep mb-3">6. 쿠키 사용</h2>
            <p className="text-ink-soft leading-relaxed">
              Kiply는 쿠키를 사용하지 않으며, 서비스 제공을 위해 로컬 스토리지를
              사용합니다. 이는 게임 진행 상황 저장 및 사용자 설정 유지를 위해
              필요합니다. Vercel Web Analytics도 쿠키를 사용하지 않습니다.
            </p>
          </section>

          <section>
            <h2 className="text-xl text-primary-deep mb-3">7. 개인정보 보호책임자</h2>
            <p className="text-ink-soft leading-relaxed">
              개인정보 처리에 관한 문의사항이 있으시면 아래 연락처로 문의해 주세요.
            </p>
            <div className="mt-3 chip-sticker p-4">
              <p className="text-ink-soft">이메일: ttggbbgg2@gmail.com</p>
            </div>
          </section>

          <section>
            <h2 className="text-xl text-primary-deep mb-3">8. 방침 변경</h2>
            <p className="text-ink-soft leading-relaxed">
              본 개인정보처리방침은 법령 및 서비스 변경에 따라 내용이 변경될 수
              있습니다. 변경 시 서비스 내 공지를 통해 안내드립니다.
            </p>
          </section>
        </motion.div>

        <div className="text-center mt-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-primary-deep hover:underline"
          >
            ← 홈으로 돌아가기
          </Link>
        </div>
      </div>
    </div>
  );
}
