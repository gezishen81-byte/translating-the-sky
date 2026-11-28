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
    dialog.innerHTML=`<header><div><small>Early Ming astronomy · Shadow-measurement exercise</small><h2 id="solar-title">Gnomon: predict and measure</h2></div><button id="solar-close" aria-label="Leave the gnomon">×</button></header>
    <p>Research goal: make a spring-equinox solar method usable with winter-solstice records. Start by checking one example.</p>
    <div class="solar-grid"><section><h3>1. Convert the day count and select a row</h3><p>Notebook Agreement: After the Winter Solstice <strong>150</strong> model days. The table counts from the spring equinox, 90 model days after the winter solstice.</p>
    <p class="solar-date-map"><strong>150 − 90 = 60</strong>：Corresponds to 60 days after the Spring Equinox. Just select the table item below.</p>
    <table><caption>Illustrative solar altitudes · Fixed location, local noon</caption><thead><tr><th>choose</th><th>days after vernal equinox</th><th>Solar altitude</th></tr></thead><tbody>${table.map(r=>`<tr><td><input type="radio" id="solar-row-${r.day}" name="solar-row" value="${r.day}" aria-label="After choosing the vernal equinox${r.day}days"></td><td><label for="solar-row-${r.day}">${r.day}</label></td><td><label for="solar-row-${r.day}">${r.height}°</label></td></tr>`).join('')}</tbody></table>
    <p>The gnomon is 2 metres high. In this exercise, shadow length = gnomon height ÷ tan(solar altitude). Select a table entry to calculate.</p><button id="solar-predict" class="primary">Record the predicted shadow length</button><p id="solar-prediction" role="status"></p></section>
    <section><h3>2. Measure the shadow independently</h3><p>Write down the forecast first, then move the red cursor to the end of the shadow on the ground and read the length.</p>
    <p class="solar-world-hint">The gnomon is in the scene on the left: the meter pole is 2 meters high and the shadow stretches along the scale. Moving the lower cursor will simultaneously move the red line on the instrument. Large scale interval 0.5 meters, small scale interval 0.05 meters.</p>
    <label for="shadow-read">Shadow length reading:<output id="shadow-value">0.00 meters</output></label><input id="shadow-read" type="range" min="0" max="1.5" step=".01" value="0" disabled><button id="solar-check" class="primary" disabled>Record and compare</button><p id="solar-result" role="status"></p><button id="solar-submit" class="primary" hidden>Submit the solar-calculation draft</button></section></div>
    <p class="fine">Yuan Tong, Mashayihei and Zhang Fu were historical figures; their joint work here is dramatized. The dates, altitude table and shadows are synthetic teaching data, not historical tables or observed events. This exercise illustrates conversion, table lookup and verification; it does not establish improved accuracy.</p>`;
    let report=null;
    $('#solar-close').onclick=()=>{dialog.close();close();};
    $('#solar-predict').onclick=()=>{
      const chosen=Number(dialog.querySelector('[name="solar-row"]:checked')?.value);
      if(chosen!==60){$('#solar-prediction').textContent='Zhang Fu: If converted to 60 days, please select the row that is also 60 days after the vernal equinox.';return;}
      forecast=Number((2/Math.tan(65*Math.PI/180)).toFixed(2));
      $('#solar-prediction').textContent=`Forecast Already Recorded: 60 Days After the Vernal Equinox → Height 65° → 2 ÷ tan(65°) ≈ ${forecast.toFixed(2)}  m. Now measure the shadow independently.`;
      $('#shadow-read').disabled=false;$('#solar-check').disabled=false;
      dialog.querySelectorAll('[name="solar-row"]').forEach(e=>e.disabled=true);$('#solar-predict').disabled=true;
    };
    $('#shadow-read').oninput=()=>{
      const reading=Number($('#shadow-read').value);$('#shadow-value').textContent=reading.toFixed(2)+' m';
      onReading(reading);
      report=null;$('#solar-submit').hidden=true;$('#solar-result').textContent='';
    };
    $('#solar-check').onclick=()=>{
      if(forecast===null)return;
      const reading=Number($('#shadow-read').value);
      if(Math.abs(reading-observed)>.021){$('#solar-result').textContent='Yuan Tong: The cursor is not yet pointed at the end of the shadow. Read according to the ground scale, do not fill in according to the forecast value.';return;}
      const residual=Number((reading-forecast).toFixed(2));
      report={day:150,springDay:60,altitude:65,predicted:forecast,measured:reading,residual};
      $('#solar-result').textContent=`Actual reading ${reading.toFixed(2)} meters, forecast ${forecast.toFixed(2)} meters, difference ${residual.toFixed(2)}  m. Zhang Fu recalculates with the original equinox-day-60 entry and obtains ${forecast.toFixed(2)}  m: adapting the starting convention has preserved this example’s prediction. Keep the measured difference and gather more observations.`;
      $('#solar-submit').hidden=false;
    };
    $('#solar-submit').onclick=()=>{if(!report)return;dialog.close();finish(report);};
    dialog.showModal();
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close();close?.();});
  window.ObservatorySolar={open};
})();
