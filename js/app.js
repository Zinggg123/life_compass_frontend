(function () {
  const STORAGE = {
    token: "lc_auth_token",
    role: "lc_role",
    user: "lc_user",
    merchant: "lc_merchant",
    bizCache: "lc_biz_cache",
    localOrders: "lc_local_orders",
    localComments: "lc_local_comments"
  };

  const API_BASE = localStorage.getItem("lc_api_base") || "http://localhost:8080";

  function safeParse(str, fallback) {
    if (!str) return fallback;
    try {
      return JSON.parse(str);
    } catch (e) {
      return fallback;
    }
  }

  function normalizeUser(user) {
    if (!user || typeof user !== "object") return null;
    const userId = user.userId || user.user_id || user.uid || "";
    return Object.assign({}, user, {
      userId: userId,
      user_id: user.user_id || userId
    });
  }

  function normalizeMerchant(merchant) {
    if (!merchant || typeof merchant !== "object") return null;
    const merchantId = merchant.merchantId || merchant.mer_id || merchant.merId || "";
    const bizId = merchant.bizId || merchant.biz_id || "";
    return Object.assign({}, merchant, {
      merchantId: merchantId,
      mer_id: merchant.mer_id || merchantId,
      bizId: bizId,
      biz_id: merchant.biz_id || bizId
    });
  }

  function getToken() {
    console.log("Getting tokens:", localStorage.getItem(STORAGE.token));
    return localStorage.getItem(STORAGE.token) || "";
  }

  function getRole() {
    console.log("Getting role:", localStorage.getItem(STORAGE.role));
    return localStorage.getItem(STORAGE.role) || "";
  }

  function getUser() {
    return normalizeUser(safeParse(localStorage.getItem(STORAGE.user), null));
  }

  function getMerchant() {
    return normalizeMerchant(safeParse(localStorage.getItem(STORAGE.merchant), null));
  }

  function setSession(role, payload) {
    const token = payload.token || payload.authToken || payload.accessToken || "";
    localStorage.setItem(STORAGE.token, token);
    localStorage.setItem(STORAGE.role, role);

    if (role === "user") {
      localStorage.setItem(STORAGE.user, JSON.stringify(normalizeUser(payload.user || payload.userInfo || payload || null)));
      localStorage.removeItem(STORAGE.merchant);
    } else {
      localStorage.setItem(STORAGE.merchant, JSON.stringify(normalizeMerchant(payload.merchant || payload.merchantInfo || payload || null)));
      localStorage.removeItem(STORAGE.user);
    }
  }

  function clearSession() {
    localStorage.removeItem(STORAGE.token);
    localStorage.removeItem(STORAGE.role);
    localStorage.removeItem(STORAGE.user);
    localStorage.removeItem(STORAGE.merchant);
  }

  async function request(path, options) {
    const cfg = options || {};
    const method = cfg.method || "POST";
    const headers = {};

    if (cfg.auth !== false && getToken()) {
      headers["authorization"] = getToken();
    }

    let body;
    if (cfg.json) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(cfg.json);
    } else if (cfg.form) {
      headers["Content-Type"] = "application/x-www-form-urlencoded;charset=UTF-8";
      body = new URLSearchParams(cfg.form).toString();
    }

    const resp = await fetch(API_BASE + path, {
      method,
      headers,
      body
    });

    let data = null;
    try {
      data = await resp.json();
    } catch (e) {
      if (!resp.ok) {
        throw new Error("网络错误: " + resp.status);
      }
    }

    if (resp.status === 401) {
      throw new Error("未登录或登录已过期");
    }

    if (!resp.ok) {
      throw new Error((data && data.message) || ("请求失败: " + resp.status));
    }

    return data;
  }

  function unwrap(result) {
    if (!result) return null;
    if (typeof result.code === "number") {
      if (result.code !== 200) {
        throw new Error(result.message || "请求失败");
      }
      return result.data;
    }
    return result;
  }

  function toApiTime(input) {
    if (!input) return "";
    return input.replace("T", " ") + ":00";
  }

  function normalizeBiz(item) {
    if (!item || typeof item !== "object") return null;
    const bizId = item.bizId || item.biz_id || "";
    const reviewCount = item.reviewCount != null ? item.reviewCount : item.review_count;
    return Object.assign({}, item, {
      bizId: bizId,
      biz_id: item.biz_id || bizId,
      reviewCount: reviewCount == null ? 0 : reviewCount,
      review_count: item.review_count == null ? (reviewCount == null ? 0 : reviewCount) : item.review_count
    });
  }

  function saveBizCache(list) {
    const oldMap = safeParse(localStorage.getItem(STORAGE.bizCache), {});
    (list || []).forEach(function (it) {
      const biz = normalizeBiz(it);
      if (biz && biz.bizId) oldMap[biz.bizId] = biz;
    });
    localStorage.setItem(STORAGE.bizCache, JSON.stringify(oldMap));
  }

  function getBizCacheById(bizId) {
    const map = safeParse(localStorage.getItem(STORAGE.bizCache), {});
    return map[bizId] || null;
  }

  function pushLocalHistory(key, item, limit) {
    const maxLen = limit || 20;
    const arr = safeParse(localStorage.getItem(key), []);
    arr.unshift(item);
    localStorage.setItem(key, JSON.stringify(arr.slice(0, maxLen)));
  }

  function getLocalHistory(key) {
    return safeParse(localStorage.getItem(key), []);
  }

  window.LifeCompass = {
    STORAGE,
    API_BASE,
    getToken,
    getRole,
    getUser,
    getMerchant,
    setSession,
    clearSession,
    request,
    unwrap,
    toApiTime,
    normalizeBiz,
    saveBizCache,
    getBizCacheById,
    pushLocalHistory,
    getLocalHistory
  };
})();
