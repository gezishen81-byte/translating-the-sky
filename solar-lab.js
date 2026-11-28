(() => {
  'use strict';
  const dialog=document.createElement('dialog');dialog.id='solar-lab';dialog.setAttribute('aria-labelledby','solar-title');
  document.body.append(dialog);
  let finish,close,onReading,forecast=null;
  const table=[{day:30,height:55},{day:60,height:65},{day:90,height:70}];
  const observed=.98; // Independent synthetic reading, not computed from the chosen forecast.
  const $=selector=>dialog.querySelector(selector);
  function open(onFinish,onClose,updateReading=()=>{}){
    finish=onFinish;close=onClose;onReading=updateReading;forecast=null;
    dialog.innerHTML=`<header><div><small>明初历算研究 · 教学测影场</small><h2 id="solar-title">测影仪 · 查表与读影</h2></div><button id="solar-close" aria-label="离开测影仪">×</button></header>
    <p>研究目标：把春分起算的太阳计算，整理成冬至起算者也能使用的步骤。本次先核对一个算例。</p>
    <div class="solar-grid"><section><h3>一 · 换算日数，选择表项</h3><p>手记约定：冬至后 <strong>150</strong> 示意日。表格按春分起算；两起点相差 90 示意日。</p>
    <p class="solar-date-map"><strong>150 − 90 = 60</strong>：对应春分后 60 日。直接选择下方表项即可。</p>
    <table><caption>太阳高度示意表 · 固定地点、当地正午</caption><thead><tr><th>选择</th><th>春分后日数</th><th>太阳高度</th></tr></thead><tbody>${table.map(r=>`<tr><td><input type="radio" id="solar-row-${r.day}" name="solar-row" value="${r.day}" aria-label="选择春分后${r.day}日"></td><td><label for="solar-row-${r.day}">${r.day}</label></td><td><label for="solar-row-${r.day}">${r.height}°</label></td></tr>`).join('')}</tbody></table>
    <p>直立表杆高 2 米。教学几何关系：影长 = 表高 ÷ tan（太阳高度）。选择表项后由工具计算。</p><button id="solar-predict" class="primary">记下影长预报</button><p id="solar-prediction" role="status"></p></section>
    <section><h3>二 · 白天读影，独立复核</h3><p>先记下预报，再把红色游标移到地面影子的末端，读取长度。</p>
    <p class="solar-world-hint">测影仪就在左侧场景中：表杆高 2 米，影子沿刻度板伸展。移动下方游标会同步移动仪器上的红线。大刻度间隔 0.5 米，小刻度间隔 0.05 米。</p>
    <label for="shadow-read">影长读数：<output id="shadow-value">0.00 米</output></label><input id="shadow-read" type="range" min="0" max="1.5" step=".01" value="0" disabled><button id="solar-check" class="primary" disabled>记录并核对</button><p id="solar-result" role="status"></p><button id="solar-submit" class="primary" hidden>提交太阳算法改编初稿</button></section></div>
    <p class="fine">元统、马沙亦黑、张辅为历史人物，本场共同研究为教学演绎。日数、高度表和日影均为合成教学数据，不是古代原表或真实天象；只演示输入适配、查表和核对，不据此宣称历法精度提高。</p>`;
    let report=null;
    $('#solar-close').onclick=()=>{dialog.close();close();};
    $('#solar-predict').onclick=()=>{
      const chosen=Number(dialog.querySelector('[name="solar-row"]:checked')?.value);
      if(chosen!==60){$('#solar-prediction').textContent='张辅：换算得到 60 日，请选择同为春分后 60 日的那一行。';return;}
      forecast=Number((2/Math.tan(65*Math.PI/180)).toFixed(2));
      $('#solar-prediction').textContent=`预报已记：春分后 60 日 → 高度 65° → 2 ÷ tan(65°) ≈ ${forecast.toFixed(2)} 米。现在独立读影。`;
      $('#shadow-read').disabled=false;$('#solar-check').disabled=false;
      dialog.querySelectorAll('[name="solar-row"]').forEach(e=>e.disabled=true);$('#solar-predict').disabled=true;
    };
    $('#shadow-read').oninput=()=>{
      const reading=Number($('#shadow-read').value);$('#shadow-value').textContent=reading.toFixed(2)+' 米';
      onReading(reading);
      report=null;$('#solar-submit').hidden=true;$('#solar-result').textContent='';
    };
    $('#solar-check').onclick=()=>{
      if(forecast===null)return;
      const reading=Number($('#shadow-read').value);
      if(Math.abs(reading-observed)>.021){$('#solar-result').textContent='元统：游标还没有对准影子末端。按地面刻度读，不要照预报值填写。';return;}
      const residual=Number((reading-forecast).toFixed(2));
      report={day:150,springDay:60,altitude:65,predicted:forecast,measured:reading,residual};
      $('#solar-result').textContent=`实读 ${reading.toFixed(2)} 米，预报 ${forecast.toFixed(2)} 米，相差 ${residual.toFixed(2)} 米。张辅按原来的春分 60 日表项复算，也是 ${forecast.toFixed(2)} 米：起点改写没有改变这个算例的预报。保留实读差值，继续积累观测。`;
      $('#solar-submit').hidden=false;
    };
    $('#solar-submit').onclick=()=>{if(!report)return;dialog.close();finish(report);};
    dialog.showModal();
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close();close?.();});
  window.ObservatorySolar={open};
})();
